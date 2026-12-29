package in.budgetbuddy;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.time.Clock;
import java.util.*;
import org.springframework.web.filter.OncePerRequestFilter;

/** A bounded single-instance throttle for the local release. */
final class AttemptGuard extends OncePerRequestFilter {
    private static final long WINDOW = 15 * 60 * 1000L;
    private record Slot(long until, int count) {}
    private final Map<String,Slot> buckets = new HashMap<>();
    private final Clock clock;

    AttemptGuard(Clock clock) { this.clock = clock; }

    synchronized boolean take(String key, int max) {
        long now = clock.millis();
        if (buckets.size() >= 10000) buckets.values().removeIf(s -> s.until() <= now);
        Slot s = buckets.get(key);
        if (s == null && buckets.size() >= 10000) return false;
        if (s == null || s.until() <= now) s = new Slot(now + WINDOW, 0);
        if (s.count() >= max) return false;
        buckets.put(key, new Slot(s.until(), s.count()+1));
        return true;
    }

    private synchronized void clear(String key) { buckets.remove(key); }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws IOException, ServletException {
        boolean login = "/api/v1/session".equals(req.getServletPath());
        boolean register = "/api/v1/register".equals(req.getServletPath());
        if (!"POST".equals(req.getMethod()) || (!login && !register)) {
            chain.doFilter(req, res);
            return;
        }
        String ip = req.getRemoteAddr();
        if (!take((login ? "login:" : "register:") + ip, login ? 40 : 12)) {
            limited(res);
            return;
        }
        if (register) {
            chain.doFilter(req,res);
            return;
        }
        String email = req.getParameter("email");
        String secret = req.getParameter("password");
        if (req.getQueryString() != null || email == null || email.length() > 254 ||
                secret == null || Identity.tooLong(secret)) {
            Security.error(res,401,"Email or password did not match.");
            return;
        }
        String key = "user:" + Identity.canonical(email);
        if (!take(key, 5)) {
            limited(res);
            return;
        }
        chain.doFilter(req,res);
        if (res.getStatus() == 204) clear(key);
    }

    void unlock(String email){clear("user:"+Identity.canonical(email));}

    private void limited(HttpServletResponse response) throws IOException {
        response.setHeader("Retry-After", "900");
        Security.error(response,429,"Too many attempts. Try again in 15 minutes.");
    }
}
