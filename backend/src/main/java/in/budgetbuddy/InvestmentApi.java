package in.budgetbuddy;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.security.Principal;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.json.JsonMapper;
import static in.budgetbuddy.InvestmentMath.*;
import static in.budgetbuddy.Errors.Problem;

@RestController
@RequestMapping("/api/v1/workspaces/{workspaceId}/investments")
class InvestmentApi {
    private final Identity identity;
    private final Ledger ledger;
    private final JdbcClient db;
    private final Clock clock;
    private final JsonMapper json=JsonMapper.builder().build();
    InvestmentApi(Identity identity,Ledger ledger,JdbcClient db,Clock clock) {
        this.identity=identity;this.ledger=ledger;this.db=db;this.clock=clock;
    }
    record Reference(String code,LocalDate effective,LocalDate checked,String label, BigDecimal value,
                     String unit,String source,String url,boolean stale){}
    record Snapshot(UUID id,String title,String date,String version,Inputs inputs,Outcome outcome){}
    record Draft(@NotBlank @Size(max=52) String title,@Valid @NotNull Inputs inputs){}
    record Result(String date,String version,Outcome outcome){}
    private UUID access(Principal p,UUID workspace,boolean write){
        UUID id=identity.current(p).id();
        ledger.access(id,workspace,write);
        return id;
    }
    @GetMapping("/sources")
    List<Reference> sources(Principal p,@PathVariable UUID workspaceId){
        access(p,workspaceId,false);
        return db.sql("""
            SELECT *, effective < CAST(? AS date)-90 AS stale
            FROM investment_reference ORDER BY effective DESC,code
            """).param(LocalDate.now(clock)).query(Reference.class).list();
    }
    @PostMapping("/preview")
    Result preview(Principal p,@PathVariable UUID workspaceId,@Valid @RequestBody Inputs inputs){
        access(p,workspaceId,false);
        return new Result(LocalDate.now(clock).toString(),VERSION,simulate(inputs));
    }
    @GetMapping
    List<Snapshot> saved(Principal p,@PathVariable UUID workspaceId){
        access(p,workspaceId,false);
        return db.sql("""
            SELECT id,title,as_of,version,inputs,outcome FROM investment_example
            WHERE workspace_id=? ORDER BY created_at DESC
            """).param(workspaceId).query((rs,n)->new Snapshot(rs.getObject(1,UUID.class),
            rs.getString(2),rs.getString(3),rs.getString(4),json.readValue(rs.getString(5),Inputs.class),
            json.readValue(rs.getString(6),Outcome.class))).list();
    }
    @PostMapping
    @Transactional
    public Snapshot save(Principal p,@PathVariable UUID workspaceId,@Valid @RequestBody Draft draft){
        UUID user=access(p,workspaceId,true);
        if(db.sql("SELECT count(*) FROM investment_example WHERE workspace_id=?")
                .param(workspaceId).query(Integer.class).single()>=20)
            throw new Problem(409,"Remove a saved scenario before adding another. Limit is 20.");
        var today=LocalDate.now(clock);
        var item=new Snapshot(UUID.randomUUID(),draft.title.strip(),today.toString(),VERSION,draft.inputs,simulate(draft.inputs));
        db.sql("""
            INSERT INTO investment_example(workspace_id,id,recorded_by,title,as_of,version,inputs,outcome)
            VALUES(?,?,?,?,?,?,CAST(? AS jsonb),CAST(? AS jsonb))
            """).params(workspaceId,item.id,user,item.title,today,item.version,json.writeValueAsString(item.inputs),
                    json.writeValueAsString(item.outcome)).update();
        return item;
    }
    @PostMapping("/{id}/remove")
    @Transactional
    public void remove(Principal p,@PathVariable UUID workspaceId,@PathVariable UUID id) {
        access(p,workspaceId,true);
        if(db.sql("DELETE FROM investment_example WHERE workspace_id=? AND id=?")
                .params(workspaceId,id).update()!=1)throw new Problem(404,"Scenario not found.");
    }
}
