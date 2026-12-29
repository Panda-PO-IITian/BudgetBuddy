package in.budgetbuddy;

import java.util.*;
import java.nio.charset.StandardCharsets;
import java.security.Principal;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.userdetails.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import static in.budgetbuddy.Errors.Problem;

@Service
class Identity implements UserDetailsService {
    private final Members members;
    private final JdbcClient db;
    private final PasswordEncoder encoder;

    Identity(Members members, JdbcClient db, PasswordEncoder encoder) {
        this.members = members;
        this.db = db;
        this.encoder = encoder;
    }

    static String canonical(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }

    static boolean tooLong(String password) {
        return password.getBytes(StandardCharsets.UTF_8).length > 72;
    }

    @Override
    public UserDetails loadUserByUsername(String email) {
        Member user = members.findByEmail(canonical(email))
                .orElseThrow(() -> new UsernameNotFoundException("Invalid credentials"));
        return User.withUsername(user.email()).password(user.passwordHash()).authorities("ROLE_USER",user.stamp()).build();
    }

    Member current(Principal principal) {
        Member user=members.findByEmail(principal.getName()).orElseThrow(() -> new Problem(401, "Sign in again."));
        if(!(principal instanceof org.springframework.security.core.Authentication auth)||
                auth.getAuthorities().stream().noneMatch(a->user.stamp().equals(a.getAuthority())))
            throw new Problem(401,"Session expired. Sign in again.");
        return user;
    }

    @Transactional
    public void register(String name, String email, String password) {
        if (tooLong(password) || password.codePointCount(0,password.length()) < 12) {
            throw new Problem(400, "Use at least 12 characters and no more than 72 UTF-8 bytes.");
        }
        Member user;
        try {
            user = members.saveAndFlush(new Member(canonical(email), name.strip(), encoder.encode(password)));
        } catch (DataIntegrityViolationException ex) {
            throw new Problem(409, "Unable to register with these details. Try signing in.");
        }
        UUID wid = UUID.randomUUID();
        db.sql("INSERT INTO workspace(id,name) VALUES (?, 'Personal workspace')").param(wid).update();
        db.sql("INSERT INTO membership(workspace_id,user_id,role) VALUES (?,?,'OWNER')")
          .params(wid,user.id()).update();
        db.sql("""
            INSERT INTO account(workspace_id,id,name,kind)
            VALUES (?,?,'Cash','CASH'), (?,?,'Bank','BANK')
            """).params(wid,UUID.randomUUID(),wid,UUID.randomUUID()).update();
    }
}
