package in.budgetbuddy;

import java.io.IOException;
import java.security.Principal;
import java.time.*;
import java.util.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import static in.budgetbuddy.Errors.Problem;

@RestController
@RequestMapping("/api/v1/workspaces/{workspaceId}")
class InsightsApi {
    final Identity identity;final Ledger ledger;final Insights insights;final JdbcClient db;final Clock clock;
    private final AttemptGuard limits;
    InsightsApi(Identity identity,Ledger ledger,Insights insights,JdbcClient db,Clock clock){
        this.identity=identity;this.ledger=ledger;this.insights=insights;this.db=db;this.clock=clock;limits=new AttemptGuard(clock);
    }
    @GetMapping("/trends")
    Map<String,Object> trends(Principal p,@PathVariable UUID workspaceId){
        ledger.access(identity.current(p).id(),workspaceId,false);
        return Map.of("history",insights.trends(workspaceId),"groups",Insights.groupNames(),
            "sizes",Insights.GROUPS.stream().map(Insights.Group::people).toList(),
            "contributed",insights.participation(workspaceId));
    }
    record Review(@NotBlank @Size(max=40) String category,@NotNull Boolean expected,@NotNull String period){}
    @PostMapping("/trends/review")
    @Transactional
    public void review(Principal p,@PathVariable UUID workspaceId,@Valid @RequestBody Review r){
        ledger.access(identity.current(p).id(),workspaceId,true);
        LocalDate start=YearMonth.now(clock).minusMonths(1).atDay(1);
        if(!YearMonth.from(start).toString().equals(r.period))throw new Problem(409,"Refresh this comparison.");
        String c=ledger.known(workspaceId,"EXPENSE",r.category);
        db.sql(r.expected?"INSERT INTO trend_review(workspace_id,period,category) VALUES(?,?,?) ON CONFLICT DO NOTHING":
            "DELETE FROM trend_review WHERE workspace_id=? AND period=? AND category=?").params(workspaceId,start,c).update();
    }
    record OptIn(@NotNull @AssertTrue Boolean optIn,@NotNull Integer group,Integer people,Boolean community){}
    record Participation(@NotNull Boolean join,@NotNull Integer group,@NotNull String month){}
    @PostMapping("/community")
    @Transactional
    public void participate(Principal p,@PathVariable UUID workspaceId,@Valid @RequestBody Participation r){
        var user=identity.current(p).id();
        if(ledger.access(user,workspaceId,true).household())throw new Problem(403,"Personal workspaces only.");
        if(r.join&&!limits.take("participate:"+user,5))throw new Problem(429,"Try again later.");
        insights.contribute(user,workspaceId,r.group,r.month,r.join);
    }
    @PostMapping("/comparison")
    Insights.Comparison compare(Principal p,@PathVariable UUID workspaceId,@Valid @RequestBody OptIn request){
        UUID user=identity.current(p).id();ledger.access(user,workspaceId,false);
        if(!limits.take("example:"+user,30))throw new Problem(429,"Try again after 15 minutes.");
        return insights.compare(workspaceId,request.group,request.people==null?1:request.people,Boolean.TRUE.equals(request.community));
    }
    @GetMapping("/reports")
    ResponseEntity<byte[]> export(Principal p,@PathVariable UUID workspaceId,@RequestParam String period,
                                   @RequestParam String format)throws IOException{
        ledger.access(identity.current(p).id(),workspaceId,false);
        if(!Set.of("pdf","xlsx").contains(format))throw new Problem(400,"Choose PDF or Excel.");
        var report=insights.report(workspaceId,period);
        boolean pdf=format.equals("pdf");
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
            .header(HttpHeaders.CONTENT_DISPOSITION,"attachment; filename=BudgetBuddy-"+period+"."+format)
            .contentType(MediaType.parseMediaType(pdf?"application/pdf":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
            .body(pdf?Reports.pdf(report):Reports.xlsx(report));
    }
}
