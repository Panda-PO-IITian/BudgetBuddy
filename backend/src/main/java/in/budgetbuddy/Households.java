package in.budgetbuddy;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.*;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.*;
import org.springframework.web.bind.annotation.*;
import static in.budgetbuddy.Errors.Problem;

@RestController
@RequestMapping("/api/v1/households")
class Households {
    private final Identity identity;
    private final Ledger ledger;
    private final JdbcClient db;
    private final AttemptGuard limits;
    Households(Identity identity,Ledger ledger,JdbcClient db,AttemptGuard limits){
        this.identity=identity;this.ledger=ledger;this.db=db;this.limits=limits;
    }
    record Name(@NotBlank @Size(max=55) @Pattern(regexp="[^\\p{Cntrl}]+") String name){}
    record Invitation(@NotBlank @Email @Size(max=254) String email,@NotNull @Pattern(regexp="EDITOR|VIEWER") String role){}
    record Change(@NotNull @Pattern(regexp="EDITOR|VIEWER|REMOVE") String role){}
    record Token(@NotBlank @Size(max=90) String code){}
    record Person(UUID id,String name,String role){}
    record Pending(UUID id,String email,String role,Instant expiresAt){}
    record Log(String actor,String action,Instant occurred){}
    record Team(List<Person> members,List<Pending> pending,List<Log> events){}
    record Preview(UUID id,String name,String role,String owner){}
    static String secret(){
        byte[] key=new byte[24];new SecureRandom().nextBytes(key);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(key);
    }
    static String digest(String s){
        try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(s.strip().getBytes(java.nio.charset.StandardCharsets.UTF_8)));}
        catch(NoSuchAlgorithmException e){throw new IllegalStateException(e);}
    }
    private Member actor(Principal p){
        var u=identity.current(p);
        if(!limits.take("share:"+u.id(),60))throw new Problem(429,"Wait before trying again.");
        return u;
    }
    private void owner(UUID id,UUID wid){
        var space=ledger.access(id,wid,true);
        if(!space.household()||!space.role().equals("OWNER"))throw new Problem(403,"Only the household owner can manage access.");
    }
    private void event(UUID wid,UUID actor,String action,UUID subject){
        db.sql("INSERT INTO access_event(workspace_id,actor,action,subject) VALUES(?,?,?,?)").params(wid,actor,action,subject).update();
    }
    @PostMapping
    @Transactional
    public Map<String,UUID> create(Principal p,@RequestBody @Valid Name body){
        UUID user=actor(p).id(),wid=UUID.randomUUID();
        db.sql("SELECT id FROM app_user WHERE id=? FOR UPDATE").param(user).query(UUID.class).single();
        if(ledger.spaces(user).stream().filter(s->s.household()&&s.role().equals("OWNER")).count()>=5)
            throw new Problem(409,"You already own five households.");
        if(ledger.spaces(user).stream().anyMatch(s->s.name().equalsIgnoreCase(body.name().strip())))
            throw new Problem(409,"Use a different workspace name.");
        db.sql("INSERT INTO workspace(id,name,household) VALUES(?,?,true)").params(wid,body.name().strip()).update();
        db.sql("INSERT INTO membership VALUES(?,?,'OWNER')").params(wid,user).update();
        db.sql("INSERT INTO account VALUES(?,?,'Bank','BANK'),(?,?,'Cash','CASH')")
            .params(wid,UUID.randomUUID(),wid,UUID.randomUUID()).update();
        event(wid,user,"Created household",user);
        return Map.of("id",wid);
    }
    @GetMapping("/{wid}")
    @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
    public Team team(Principal p,@PathVariable UUID wid){
        var space=ledger.access(identity.current(p).id(),wid,false);
        if(!space.household())throw new Problem(404,"Household unavailable.");
        var people=db.sql("""
            SELECT u.id,u.display_name AS name,m.role FROM membership m JOIN app_user u ON m.user_id=u.id
            WHERE workspace_id=? ORDER BY (role='OWNER') DESC,u.display_name
            """).param(wid).query(Person.class).list();
        if(!space.role().equals("OWNER"))return new Team(people,List.of(),List.of());
        var pending=db.sql("SELECT id,email,role,expires_at FROM household_invite WHERE workspace_id=? AND expires_at>now() ORDER BY expires_at")
            .param(wid).query(Pending.class).list();
        var log=db.sql("""
            SELECT coalesce(u.display_name,'Former member') AS actor,e.action,e.occurred FROM access_event e
            LEFT JOIN app_user u ON u.id=e.actor WHERE e.workspace_id=? ORDER BY e.id DESC LIMIT 20
            """).param(wid).query(Log.class).list();
        return new Team(people,pending,log);
    }
    @PostMapping("/{wid}/invite")
    @Transactional
    public Token invite(Principal p,@PathVariable UUID wid,@Valid @RequestBody Invitation input){
        var user=actor(p);owner(user.id(),wid);
        String email=Identity.canonical(input.email());
        if(db.sql("SELECT count(*) FROM membership m JOIN app_user u ON u.id=m.user_id WHERE workspace_id=? AND u.email=?")
            .params(wid,email).query(Integer.class).single()>0)throw new Problem(409,"This person already belongs to the household.");
        db.sql("DELETE FROM household_invite WHERE workspace_id=? AND expires_at<=now()").param(wid).update();
        UUID id=UUID.randomUUID();String code=secret();
        if(db.sql("""
            INSERT INTO household_invite(id,workspace_id,email,role,digest,expires_at)
            VALUES(?,?,?,?,?,now()+interval '7 days') ON CONFLICT DO NOTHING
            """).params(id,wid,email,input.role(),digest(code)).update()!=1)
            throw new Problem(409,"Cancel the existing invitation before replacing it.");
        event(wid,user.id(),"Invited "+input.role(),id);
        return new Token(code);
    }
    @PostMapping("/{wid}/cancel/{id}")
    @Transactional
    public void cancel(Principal p,@PathVariable UUID wid,@PathVariable UUID id){
        UUID user=actor(p).id();owner(user,wid);
        if(db.sql("DELETE FROM household_invite WHERE workspace_id=? AND id=?").params(wid,id).update()!=1)
            throw new Problem(404,"Invitation unavailable.");
        event(wid,user,"Cancelled invitation",id);
    }
    private Preview lookup(Member user,Token code){
        return db.sql("""
            SELECT w.id,w.name,i.role,u.display_name AS owner FROM household_invite i
            JOIN workspace w ON w.id=i.workspace_id JOIN membership m ON m.workspace_id=w.id AND m.role='OWNER'
            JOIN app_user u ON u.id=m.user_id WHERE w.household AND i.email=? AND i.digest=? AND i.expires_at>now()
            """).params(user.email(),digest(code.code())).query(Preview.class).optional()
            .orElseThrow(()->new Problem(404,"Invitation expired or unavailable for this account."));
    }
    @PostMapping("/preview")
    Preview preview(Principal p,@Valid @RequestBody Token input){return lookup(actor(p),input);}
    @PostMapping("/join")
    @Transactional
    public Preview join(Principal p,@Valid @RequestBody Token input){
        var user=actor(p);
        db.sql("SELECT id FROM app_user WHERE id=? FOR UPDATE").param(user.id()).query(UUID.class).single();
        var info=lookup(user,input);
        db.sql("SELECT id FROM workspace WHERE id=? FOR UPDATE").param(info.id()).query(UUID.class).optional();
        if(db.sql("DELETE FROM household_invite WHERE workspace_id=? AND email=? AND digest=? AND expires_at>clock_timestamp()")
            .params(info.id(),user.email(),digest(input.code())).update()!=1)throw new Problem(409,"Invitation unavailable.");
        if(db.sql("INSERT INTO membership VALUES(?,?,?) ON CONFLICT DO NOTHING").params(info.id(),user.id(),info.role()).update()!=1)
            throw new Problem(409,"You already belong to this household.");
        event(info.id(),user.id(),"Joined as "+info.role(),user.id());
        return info;
    }
    @PostMapping("/{wid}/members/{id}")
    @Transactional
    public void change(Principal p,@PathVariable UUID wid,@PathVariable UUID id,@Valid @RequestBody Change input){
        UUID user=actor(p).id();
        if(user.equals(id)&&input.role().equals("REMOVE")){
            var s=ledger.access(user,wid,false);
            if(!s.household()||s.role().equals("OWNER"))throw new Problem(403,"The owner cannot leave.");
            db.sql("SELECT id FROM workspace WHERE id=? FOR UPDATE").param(wid).query(UUID.class).single();
        }else owner(user,wid);
        int changed=input.role().equals("REMOVE")?
            db.sql("DELETE FROM membership WHERE workspace_id=? AND user_id=? AND role<>'OWNER'").params(wid,id).update():
            db.sql("UPDATE membership SET role=? WHERE workspace_id=? AND user_id=? AND role<>'OWNER'").params(input.role(),wid,id).update();
        if(changed!=1)throw new Problem(409,"Check the current membership.");
        event(wid,user,user.equals(id)?"Left household":"Member access · "+input.role(),id);
    }
}
