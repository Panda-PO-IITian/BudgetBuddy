package in.budgetbuddy;

import java.util.*;
import java.security.Principal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.*;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.json.JsonMapper;
import static in.budgetbuddy.Errors.Problem;

@RestController
@RequestMapping("/api/v1")
class AccountApi {
    private final Identity identity;
    private final Ledger ledger;
    private final JdbcClient db;
    private final AttemptGuard guard;
    private final PasswordEncoder encoder;
    private final JsonMapper json=JsonMapper.builder().enable(tools.jackson.databind.DeserializationFeature.USE_BIG_DECIMAL_FOR_FLOATS).build();
    AccountApi(Identity identity,Ledger ledger,JdbcClient db,AttemptGuard guard,PasswordEncoder encoder){
        this.identity=identity;this.ledger=ledger;this.db=db;this.guard=guard;this.encoder=encoder;
    }
    record Verify(@NotBlank @Size(max=72) String password){}
    record Deletion(@NotBlank @Size(max=72) String password,@NotNull @Pattern(regexp="DELETE") String confirm){}
    record PasswordChange(@NotBlank @Size(max=72) String currentPassword,
                          @NotBlank @Size(min=8,max=72) String newPassword){}
    record Reset(@NotBlank @Size(max=90) String code,@NotBlank @Size(min=8,max=72) String password){}
    private Member verify(Principal p,String password){
        var user=identity.current(p);
        if(!guard.take("verify:"+user.id(),8))throw new Problem(429,"Try again in 15 minutes.");
        String current=db.sql("SELECT password_hash FROM app_user WHERE id=? FOR UPDATE").param(user.id()).query(String.class).single();
        if(Identity.tooLong(password)||!encoder.matches(password,current))throw new Problem(400,"Check your current password.");
        return user;
    }
    @PostMapping("/account/recovery")
    @Transactional
    public Households.Token link(Principal p,@Valid @RequestBody Verify input){
        var user=verify(p,input.password());String code=Households.secret();
        db.sql("""
            INSERT INTO recovery VALUES(?,?,now()+interval '24 hours')
            ON CONFLICT(user_id) DO UPDATE SET digest=excluded.digest,expires_at=excluded.expires_at
            """).params(user.id(),Households.digest(code)).update();
        return new Households.Token(code);
    }
    @PostMapping("/recover")
    @Transactional
    public void recover(HttpServletRequest req,@Valid @RequestBody Reset input){
        if(!guard.take("reset:"+req.getRemoteAddr(),15))throw new Problem(429,"Try again in 15 minutes.");
        if(Identity.tooLong(input.password())||input.password().codePointCount(0,input.password().length())<8)
            throw new Problem(400,"Use 8 characters or more within 72 UTF-8 bytes.");
        String code=Households.digest(input.code());
        var user=db.sql("SELECT u.id FROM app_user u JOIN recovery r ON u.id=r.user_id WHERE digest=? AND expires_at>now() FOR UPDATE OF u")
            .param(code).query(UUID.class).optional().orElseThrow(()->new Problem(400,"Invalid or expired link."));
        if(db.sql("DELETE FROM recovery WHERE user_id=? AND digest=? AND expires_at>clock_timestamp()").params(user,code).update()!=1)
            throw new Problem(400,"Invalid or expired link.");
        replacePassword(req,user,input.password());
    }

    @PostMapping("/account/password")
    @Transactional
    public void changePassword(Principal p,HttpServletRequest req,@Valid @RequestBody PasswordChange input){
        var user=verify(p,input.currentPassword());
        if(input.currentPassword().equals(input.newPassword()))
            throw new Problem(400,"Choose a different password from your current one.");
        if(Identity.tooLong(input.newPassword())||input.newPassword().codePointCount(0,input.newPassword().length())<8)
            throw new Problem(400,"Use at least 8 characters within 72 UTF-8 bytes.");
        db.sql("DELETE FROM recovery WHERE user_id=?").param(user.id()).update();
        replacePassword(req,user.id(),input.newPassword());
    }

    private void replacePassword(HttpServletRequest req,UUID user,String password){
        String email=db.sql("UPDATE app_user SET password_hash=?,auth_version=auth_version+1 WHERE id=? RETURNING email")
            .params(encoder.encode(password),user).query(String.class).single();
        guard.unlock(email);
        if(req.getSession(false)!=null)req.getSession().invalidate();
    }
    // Fixed, child-first allowlist. No table or column name is taken from a request.
    private static final List<String> DATA=List.of("recurring_resolution","recurring_item","import_marker","label_rule",
        "community_sample","trend_review","savings_plan","investment_example","monthly_budget","custom_label","posting","ledger_entry","account");
    @PostMapping("/account/export")
    @Transactional(isolation=Isolation.REPEATABLE_READ)
    public Map<String,Object> export(Principal p,@Valid @RequestBody Verify input){
        var user=verify(p,input.password());
        var spaces=new ArrayList<Map<String,Object>>();
        for(var s:ledger.spaces(user.id())){
            var item=new LinkedHashMap<String,Object>();item.put("workspace",s);
            // Keep decimal precision through the browser by downloading the response as bytes.
            for(var table:DATA){
                var rows=db.sql("SELECT (to_jsonb(t)-'request_data'-'request_key')::text FROM "+table+" t WHERE workspace_id=?")
                    .param(s.id()).query(String.class).list();
                item.put(table,rows.stream().map(r->json.readTree(r)).toList());
            }
            spaces.add(item);
        }
        return Map.of("format","budgetbuddy-v1","name",user.displayName(),"email",user.email(),"workspaces",spaces);
    }
    @PostMapping("/account/delete")
    @Transactional
    public void delete(Principal p,HttpServletRequest req,@Valid @RequestBody Deletion input){
        var user=verify(p,input.password());
        if(db.sql("SELECT EXISTS(SELECT FROM site_admin WHERE user_id=?)").param(user.id()).query(Boolean.class).single())
            throw new Problem(409,"Revoke the site administrator grant before deleting this account.");
        for(var s:ledger.spaces(user.id())){
            if(s.role().equals("OWNER")){
                ledger.access(user.id(),s.id(),true);
                if(db.sql("SELECT count(*) FROM membership WHERE workspace_id=?").param(s.id()).query(Integer.class).single()>1)
                    throw new Problem(409,"Remove other members before deleting a household you own.");
                for(var table:DATA)db.sql("DELETE FROM "+table+" WHERE workspace_id=?").param(s.id()).update();
                for(var table:List.of("household_invite","access_event","membership"))
                    db.sql("DELETE FROM "+table+" WHERE workspace_id=?").param(s.id()).update();
                db.sql("DELETE FROM workspace WHERE id=?").param(s.id()).update();
            }else{
                db.sql("DELETE FROM membership WHERE workspace_id=? AND user_id=?").params(s.id(),user.id()).update();
                db.sql("INSERT INTO access_event(workspace_id,actor,action,subject) VALUES(?,?,'Left on account deletion',?)")
                    .params(s.id(),user.id(),user.id()).update();
            }
        }
        db.sql("DELETE FROM household_invite WHERE email=?").param(user.email()).update();
        db.sql("DELETE FROM recovery WHERE user_id=?").param(user.id()).update();
        // Retain a non-login author ID when a household ledger references the former member.
        db.sql("UPDATE app_user SET email=?,display_name='Former member',password_hash='!',auth_version=auth_version+1 WHERE id=?")
            .params(UUID.randomUUID()+"@removed.invalid",user.id()).update();
        db.sql("""
            DELETE FROM app_user u WHERE id=? AND NOT EXISTS(SELECT FROM ledger_entry WHERE created_by=u.id OR reversed_by=u.id)
              AND NOT EXISTS(SELECT FROM savings_plan WHERE saved_by=u.id)
              AND NOT EXISTS(SELECT FROM recurring_resolution WHERE actor=u.id)
              AND NOT EXISTS(SELECT FROM investment_example WHERE recorded_by=u.id)
            """).param(user.id()).update();
        req.getSession().invalidate();
    }
}
