package in.budgetbuddy;

import java.security.Principal;
import java.util.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
class SessionApi {
    record Registration(
        @NotBlank @Size(max=60) @Pattern(regexp="^[^\\p{Cntrl}]+$") String displayName,
        @NotBlank @Email @Size(max=254) String email,
        @NotBlank @Size(min=12,max=72) String password) {}
    record Session(UUID id, String displayName, String email, List<Ledger.Space> workspaces) {}

    private final Identity identity;
    private final Ledger ledger;

    SessionApi(Identity identity, Ledger ledger) {
        this.identity = identity;
        this.ledger = ledger;
    }

    @GetMapping("/csrf")
    Map<String,String> csrf(CsrfToken token) {
        return Map.of("token",token.getToken());
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    void register(@RequestBody @Valid Registration request) {
        identity.register(request.displayName(),request.email(),request.password());
    }

    @GetMapping("/session")
    Session session(Principal principal) {
        Member member = identity.current(principal);
        return new Session(member.id(),member.displayName(),member.email(),ledger.spaces(member.id()));
    }
}
