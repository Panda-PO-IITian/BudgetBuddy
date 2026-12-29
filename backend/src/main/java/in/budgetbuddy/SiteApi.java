package in.budgetbuddy;

import java.math.BigDecimal;
import java.security.Principal;
import java.time.*;
import java.util.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import static in.budgetbuddy.Errors.Problem;

@RestController
@RequestMapping("/api/v1/site")
class SiteApi {
    private final Identity identity;
    private final JdbcClient db;
    private final Clock clock;
    private final AttemptGuard limits;
    SiteApi(Identity identity,JdbcClient db,Clock clock,AttemptGuard limits){
        this.identity=identity;this.db=db;this.clock=clock;this.limits=limits;
    }
    record Info(boolean admin,String message){}
    record Notice(@NotNull @Size(max=220) @Pattern(regexp="[^\\p{Cntrl}]*") String message){}
    record Address(@NotBlank @Email @Size(max=254) String email){}
    record Rate(@NotNull LocalDate effective,@NotNull @DecimalMin("0") @DecimalMax("30") @Digits(integer=2,fraction=2) BigDecimal value){}
    record Event(Instant occurred,UUID actor,String action,String detail){}
    boolean admin(UUID id){
        return db.sql("SELECT EXISTS(SELECT FROM site_admin WHERE user_id=?)").param(id).query(Boolean.class).single();
    }
    private UUID requireAdmin(Principal p){
        UUID user=identity.current(p).id();
        if(!admin(user))throw new Problem(403,"Site administrator access required.");
        if(!limits.take("admin:"+user,60))throw new Problem(429,"Try again later.");
        return user;
    }
    private void audit(UUID actor,String action,String detail){
        db.sql("INSERT INTO admin_event(actor,action,detail) VALUES(?,?,?)").params(actor,action,detail).update();
    }
    @GetMapping
    Info info(Principal p){
        return new Info(admin(identity.current(p).id()),db.sql("SELECT message FROM notice WHERE expires_at>now()")
            .query(String.class).optional().orElse(""));
    }
    @GetMapping("/events")
    List<Event> auditLog(Principal p){
        requireAdmin(p);
        return db.sql("SELECT occurred,actor,action,detail FROM admin_event ORDER BY id DESC LIMIT 30").query(Event.class).list();
    }
    @PostMapping("/notice")
    @Transactional
    public void notice(Principal p,@Valid @RequestBody Notice input){
        UUID user=requireAdmin(p);
        String value=input.message().strip();
        db.sql("""
            INSERT INTO notice(message,expires_at) VALUES(?,now()+interval '7 days')
            ON CONFLICT(singleton) DO UPDATE SET message=excluded.message,expires_at=excluded.expires_at
            """).param(value).update();
        audit(user,value.isEmpty()?"Cleared announcement":"Published announcement",value);
    }
    @PostMapping("/unlock")
    @Transactional
    public void unlock(Principal p,@Valid @RequestBody Address input){
        UUID user=requireAdmin(p);
        String email=Identity.canonical(input.email());
        var target=db.sql("SELECT id FROM app_user WHERE email=?").param(email).query(UUID.class).optional()
            .orElseThrow(()->new Problem(404,"Account unavailable."));
        audit(user,"Cleared sign-in limit",target.toString());
        limits.unlock(email);
    }
    @PostMapping("/rate")
    @Transactional
    public void rate(Principal p,@Valid @RequestBody Rate input){
        UUID user=requireAdmin(p);
        LocalDate today=LocalDate.now(clock);
        if(input.effective().isAfter(today)||input.effective().isBefore(LocalDate.of(1900,1,1)))
            throw new Problem(400,"Enter a valid effective date through today.");
        int count=db.sql("""
            INSERT INTO investment_reference(code,effective,checked,label,value,unit,source,url)
            SELECT code,?,?,label,?,unit,source,url FROM investment_reference WHERE code='FD12' ORDER BY effective DESC LIMIT 1
            ON CONFLICT DO NOTHING
            """).params(input.effective(),today,input.value()).update();
        if(count!=1)throw new Problem(409,"An observation already exists on that date.");
        audit(user,"Added FD12 reference",input.effective()+" · "+input.value().toPlainString()+"%");
    }
}
