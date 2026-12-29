package in.budgetbuddy;

import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Clock;
import org.springframework.context.annotation.*;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
class Security {
    @Bean
    PasswordEncoder passwords() {
        return new BCryptPasswordEncoder(12);
    }

    static void error(HttpServletResponse response, int status, String message) throws IOException {
        response.setContentType("application/json");
        response.setStatus(status);
        response.getWriter().write("{\"message\":\"" + message + "\"}");
    }

    @Bean
    AttemptGuard guard(Clock clock){return new AttemptGuard(clock);}
    @Bean
    org.springframework.boot.web.servlet.FilterRegistrationBean<AttemptGuard> registration(AttemptGuard guard){
        var registration=new org.springframework.boot.web.servlet.FilterRegistrationBean<>(guard);
        registration.setEnabled(false);
        return registration;
    }
    @Bean
    SecurityFilterChain api(HttpSecurity http, AttemptGuard guard) throws Exception {
        // Keep Spring's session-backed CSRF protection, including login and logout.
        return http
            .authorizeHttpRequests(routes -> routes
                .dispatcherTypeMatchers(jakarta.servlet.DispatcherType.ERROR).permitAll()
                .requestMatchers(HttpMethod.GET, "/", "/index.html", "/assets/**", "/sw.js", "/manifest.webmanifest", "/api/v1/csrf").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/v1/recover", "/api/v1/register", "/api/v1/session").permitAll()
                .requestMatchers("/api/v1/**").authenticated()
                .anyRequest().denyAll())
            .requestCache(c -> c.disable())
            .sessionManagement(s -> s.sessionFixation(f -> f.changeSessionId()))
            .headers(h -> h.contentSecurityPolicy(c ->
                c.policyDirectives("default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'")))
            .exceptionHandling(e -> e
                .authenticationEntryPoint((req,res,ex) -> error(res,401,"Please sign in."))
                .accessDeniedHandler((req,res,ex) -> error(res,403,"Access denied or session expired. Refresh and try again.")))
            .addFilterBefore(guard, UsernamePasswordAuthenticationFilter.class)
            .formLogin(login -> login.loginPage("/").loginProcessingUrl("/api/v1/session")
                .usernameParameter("email")
                .successHandler((req,res,auth) -> res.setStatus(204))
                .failureHandler((req,res,ex) -> error(res,401,"Email or password did not match.")))
            .logout(logout -> logout.logoutUrl("/api/v1/logout")
                .invalidateHttpSession(true).clearAuthentication(true).deleteCookies("BBSESSION")
                .logoutSuccessHandler((req,res,auth) -> res.setStatus(204)))
            .build();
    }
}
