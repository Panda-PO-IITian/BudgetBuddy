package in.budgetbuddy;

import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import tools.jackson.databind.json.JsonMapper;
import static java.math.BigDecimal.ZERO;
import static java.math.RoundingMode.*;
import static in.budgetbuddy.PlannerApi.*;
import static in.budgetbuddy.GoalMath.*;
import static in.budgetbuddy.Errors.Problem;

@Service
class Planner {
    static final String FORMULA="opening-only-v1";
    private final JdbcClient db;
    private final Ledger ledger;
    private final Clock clock;
    private final JsonMapper json=JsonMapper.builder().build();
    Planner(JdbcClient db, Ledger ledger, Clock clock) {
        this.db=db; this.ledger=ledger; this.clock=clock;
    }
    record Event(UUID id,String day,String label,BigDecimal delta) {}
    record Month(String month,BigDecimal actual,BigDecimal adjusted,List<Event> events) {}
    record History(List<Month> months,int coverage,BigDecimal average,BigDecimal median,
                   BigDecimal lowest,BigDecimal capacity) {}
    record Projection(BigDecimal backed,int horizon,Forecast ideal,Forecast baseline,
                      BigDecimal allocated,Forecast behaviour,Forecast stress) {}
    record Result(Plan plan,String month,BigDecimal balance,BigDecimal unassigned,History history,
                  List<Projection> projections,String formula) {}

    private Plan latest(UUID wid) {
        return db.sql("SELECT inputs::text FROM savings_plan WHERE workspace_id=? ORDER BY revision DESC LIMIT 1")
            .param(wid).query(String.class).optional().map(s->json.readValue(s,Plan.class))
            .orElseGet(()->new Plan(0L,ZERO,ZERO,ZERO,ZERO,List.of(),List.of()));
    }
    @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
    public Result read(UUID user,UUID wid,Plan proposed,Scenario scenario) {
        ledger.access(user,wid,false);
        Plan stored=latest(wid);
        if(proposed!=null) checkRevision(proposed,stored);
        return calculate(wid, proposed==null?stored:proposed, scenario,false);
    }
    private void checkRevision(Plan proposed,Plan stored) {
        if(!proposed.revision().equals(stored.revision()))
            throw new Problem(409,"This plan changed in another session. Reload the saved plan before editing.");
    }
    @Transactional
    public Result save(UUID user,UUID wid,Plan draft) {
        ledger.access(user,wid,true);
        checkRevision(draft,latest(wid));
        Plan plan=new Plan(draft.revision()+1,draft.reserve(),draft.buffer(),draft.principal(),
                           draft.topup(),draft.goals(),draft.excluded());
        Result result=calculate(wid,plan,null,true);
        if(result.unassigned.signum()<0)
            throw new Problem(409,"The reserve and goals exceed your combined balances. Reduce allocations or update balances.");
        // Keep the numerical evidence without copying transaction notes into each revision.
        var evidence=Map.of("balance",result.balance,"months",result.history.months.stream()
            .map(m->List.of(m.month,m.actual,m.adjusted,m.events.size())).toList(),"projections",result.projections);
        db.sql("""
            INSERT INTO savings_plan(workspace_id,revision,as_of,saved_by,formula_version,inputs,evidence)
            VALUES (?,?,?,?,?,CAST(? AS jsonb),CAST(? AS jsonb))
            """).params(wid,plan.revision(),LocalDate.now(clock),user,FORMULA,
                json.writeValueAsString(plan),json.writeValueAsString(evidence)).update();
        return result;
    }

    private Result calculate(UUID wid,Plan draft,Scenario scenario,boolean saving) {
        YearMonth now=YearMonth.now(clock);
        if(scenario!=null && scenario.index()>=draft.goals().size()) throw new Problem(400,"Choose a goal.");
        var events=db.sql("""
            SELECT id,posted_on,category,note,delta FROM ledger_history
            WHERE workspace_id=? AND NOT reversed AND kind IN ('INCOME','EXPENSE','REFUND')
              AND posted_on>=? AND posted_on<? ORDER BY posted_on DESC,id
            """).params(wid,now.minusMonths(6).atDay(1),now.atDay(1))
            .query((rs,i)->new Event(rs.getObject(1,UUID.class),rs.getString(2),
                rs.getString(3)+(rs.getString(4).isBlank()?"":" · "+rs.getString(4)),rs.getBigDecimal(5))).list();
        Set<UUID> valid=new HashSet<>(), ignored=new HashSet<>();
        events.forEach(e->valid.add(e.id));
        List<ExceptionItem> keep=new ArrayList<>();
        for(var item:draft.excluded()) {
            if(valid.contains(item.id()) && ignored.add(item.id())) keep.add(item);
            else if(saving) throw new Problem(400,"An excluded item is outside your current history. Reload the plan.");
        }
        Plan plan=new Plan(draft.revision(),draft.reserve(),draft.buffer(),draft.principal(),
            draft.topup(),draft.goals(),keep);
        var history=history(now,events,ignored,plan.buffer().add(plan.principal()).add(plan.topup()));
        BigDecimal balance=ledger.accounts(wid).stream().map(a->new BigDecimal(a.balance())).reduce(ZERO,BigDecimal::add);
        BigDecimal free=balance.max(ZERO).subtract(plan.reserve()), remaining=history.capacity;
        var projections=new ArrayList<Projection>();
        Set<String> names=new HashSet<>();
        for(var g:plan.goals()) {
            if(!names.add(g.name().strip().toLowerCase(Locale.ROOT))) throw new Problem(400,"Choose a different name for each goal.");
            int horizon=months(now,g.deadline());
            if(saving && horizon==0) throw new Problem(400,"Set each deadline to a future month before saving.");
            int lock=g.release()==null?0:months(now,g.release());
            var backed=g.opening().min(free.max(ZERO));
            free=free.subtract(g.opening());
            Forecast ideal=project(g.target(),g.opening(),lock,g.rate(),horizon,g.deposit(),NORMAL);
            Forecast baseline=project(g.target(),g.opening(),lock,ZERO,horizon,g.deposit(),NORMAL);
            BigDecimal allocated=null;
            Forecast behaviour=null,stress=null;
            if(remaining!=null) {
                Forecast need=backed.compareTo(g.opening())==0?ideal:
                    project(g.target(),backed,lock,g.rate(),horizon,g.deposit(),NORMAL);
                allocated=need.needed()==null?ZERO:remaining.min(need.needed());
                remaining=remaining.subtract(allocated);
                behaviour=project(g.target(),backed,lock,g.rate(),horizon,allocated,NORMAL);
            }
            if(scenario!=null && scenario.index()==projections.size())
                stress=project(g.target(),g.opening(),lock,g.rate(),horizon,g.deposit(),
                    new Shock(scenario.skip(),scenario.loss(),scenario.bill(),scenario.inflation()));
            projections.add(new Projection(backed,horizon,ideal,baseline,allocated,behaviour,stress));
        }
        return new Result(plan,now.toString(),balance,free,history,projections,FORMULA);
    }

    static History history(YearMonth now,List<Event> events,Set<UUID> ignored,BigDecimal deductions) {
        var rows=new ArrayList<Month>();
        var samples=new ArrayList<BigDecimal>();
        for(int i=6;i>=1;i--) {
            String month=now.minusMonths(i).toString();
            List<Event> items=events.stream().filter(e->e.day.startsWith(month)).toList();
            BigDecimal actual=ZERO, adjusted=ZERO;
            for(Event e:items) {
                actual=actual.add(e.delta);
                if(!ignored.contains(e.id)) adjusted=adjusted.add(e.delta);
            }
            rows.add(new Month(month,actual,adjusted,items));
            if(!items.isEmpty()) samples.add(adjusted);
        }
        int n=samples.size();
        if(n<3) return new History(rows,n,null,null,null,null);
        samples.sort(BigDecimal::compareTo);
        BigDecimal total=samples.stream().reduce(ZERO,BigDecimal::add);
        BigDecimal median=samples.get(n/2).add(samples.get((n-1)/2)).divide(BigDecimal.TWO,2,HALF_UP);
        BigDecimal capacity=total.subtract(deductions.multiply(BigDecimal.valueOf(n)))
                .divide(BigDecimal.valueOf(n),0,FLOOR).max(ZERO);
        return new History(rows,n,total.divide(BigDecimal.valueOf(n),2,HALF_UP),median,samples.get(0),capacity);
    }
}
