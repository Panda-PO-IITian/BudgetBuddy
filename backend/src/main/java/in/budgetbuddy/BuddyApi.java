package in.budgetbuddy;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import java.util.*;
import org.springframework.web.bind.annotation.*;
import static in.budgetbuddy.Buddy.*;

@RestController
@RequestMapping("/api/v1/workspaces/{workspaceId}/buddy")
class BuddyApi {
    record Question(@NotBlank @Size(max=320) String question,
                    @Pattern(regexp="[0-9]{4}-[0-9]{2}") String month,
                    @Size(max=48) String goal, Boolean consent) {}
    record Reply(Answer answer,String source,Text tip){}
    private final Identity identity;
    private final Ledger ledger;
    private final Buddy buddy;
    private final AttemptGuard limits;
    private final BuddyGuide guide;

    BuddyApi(Identity identity,Ledger ledger,Buddy buddy,java.time.Clock clock,BuddyGuide guide){
        this.identity=identity;this.ledger=ledger;this.buddy=buddy;this.limits=new AttemptGuard(clock);this.guide=guide;
    }
    @GetMapping
    Map<String,Boolean> options(Principal p,@PathVariable UUID workspaceId){
        ledger.access(identity.current(p).id(),workspaceId,false);
        return Map.of("enabled",guide.enabled());
    }
    @PostMapping
    Reply ask(Principal p,@PathVariable UUID workspaceId,@Valid @RequestBody Question input){
        UUID user=identity.current(p).id();
        if(!limits.take("buddy:"+user,90))throw new Errors.Problem(429,"Please wait before asking again.");
        var a=buddy.calculate(user,workspaceId,input);
        // No external or local model call while holding a database transaction.
        return guide.explain(a,Boolean.TRUE.equals(input.consent()));
    }
}
