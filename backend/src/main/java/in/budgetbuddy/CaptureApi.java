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
import org.springframework.web.multipart.MultipartFile;
import static in.budgetbuddy.Errors.Problem;
import static in.budgetbuddy.Statement.bad;

@RestController
@RequestMapping("/api/v1/workspaces/{workspaceId}")
class CaptureApi {
    private final Identity identity;
    private final Ledger ledger;
    private final JdbcClient db;
    private final Clock clock;
    CaptureApi(Identity identity,Ledger ledger,JdbcClient db,Clock clock){
        this.identity=identity;this.ledger=ledger;this.db=db;this.clock=clock;
    }
    record Candidate(int row,LocalDate day,String note,BigDecimal delta,String category,String reference,
                     String kind,String warning,boolean blocked){}
    record Pick(@NotNull Integer row,@NotBlank @Size(max=40) String category,Boolean remember,Boolean reviewed){}
    record Selection(@NotEmpty @Size(max=300) List<@Valid @NotNull Pick> picks){}
    record Key(LocalDate day,BigDecimal delta,String merchant){}
    static String normalize(String s){return s.strip().replaceAll("\\s+"," ").toLowerCase(Locale.ROOT);}
    private String suggest(String kind,String merchant){
        if(kind.equals("INCOME")) return merchant.contains("salary")?"Salary":"Other";
        if(merchant.matches(".*(cafe|canteen|zomato|swiggy|grocer|restaurant).*"))return "Food";
        if(merchant.matches(".*(metro|uber|ola cab|petrol|railway).*"))return "Transport";
        if(merchant.matches(".*(pharmac|hospital|clinic).*"))return "Health";
        if(merchant.matches(".*(tuition|university|course fee).*"))return "Education";
        return "Other";
    }
    private List<Candidate> scan(UUID wid,UUID account,MultipartFile file){
        var wallet=ledger.accounts(wid).stream().filter(a->a.id().equals(account)).findFirst()
                .orElseThrow(()->new Problem(404,"Account unavailable."));
        var rows=Statement.read(file,LocalDate.now(clock));
        Set<String> refs=new HashSet<>(),amounts=new HashSet<>();
        Set<Key> exact=new HashSet<>(),unreferenced=new HashSet<>();
        Map<String,String> remembered=new HashMap<>();
        db.sql("SELECT kind,merchant,category FROM label_rule WHERE workspace_id=?").param(wid)
            .query((rs,n)->remembered.put(rs.getString(1)+rs.getString(2),rs.getString(3))).list();
        db.sql("""
            SELECT e.posted_on,p.amount,e.note,m.bank_ref FROM ledger_entry e
            JOIN posting p ON p.workspace_id=e.workspace_id AND p.entry_id=e.id
            LEFT JOIN import_marker m ON m.workspace_id=e.workspace_id AND m.entry_id=e.id
            WHERE e.workspace_id=? AND p.account_id=? AND e.reversed_at IS NULL
            UNION ALL SELECT posted_on,delta,merchant,bank_ref FROM import_marker WHERE workspace_id=? AND account_id=?
            """).params(wid,account,wid,account).query((rs,n)->{
                Key k=new Key(rs.getObject(1,LocalDate.class),rs.getBigDecimal(2).setScale(2),normalize(rs.getString(3)));
                amounts.add(k.day+"|"+k.delta);exact.add(k);
                if(rs.getString(4)!=null)refs.add(rs.getString(4));else unreferenced.add(k);
                return true;
            }).list();
        var labels=Map.of("EXPENSE",ledger.labels(wid,"EXPENSE"),"INCOME",ledger.labels(wid,"INCOME"));
        List<Candidate> out=new ArrayList<>();
        for(var row:rows){
            String kind=row.delta().signum()>0?"INCOME":"EXPENSE";
            String merchant=normalize(row.note()),reference=normalize(row.reference());
            if(reference.length()>100||merchant.length()>120)throw bad("Shorten the reference or description.");
            Key key=new Key(row.day(),row.delta().setScale(2),merchant);
            boolean duplicate=reference.isEmpty()?exact.contains(key):refs.contains(reference)||unreferenced.contains(key);
            boolean mismatch=!row.account().isBlank()&&!wallet.name().equalsIgnoreCase(row.account());
            boolean similar=amounts.contains(key.day+"|"+key.delta);
            String match=labels.get(kind).stream().filter(c->c.equalsIgnoreCase(row.category())).findFirst().orElse(null);
            String category=remembered.get(kind+merchant);
            if(category==null || !labels.get(kind).contains(category))
                category=match!=null?match:suggest(kind,merchant);
            String warning=mismatch?"Account mismatch":duplicate?"Duplicate":
                similar?"Same date and amount":merchant.matches(".*(withdrawal|transfer|refund|reversal|atm ).*")?
                "Check transfer or refund":match==null&&!row.category().isBlank()?"Check unknown label":"";
            out.add(new Candidate(out.size()+1,row.day(),row.note(),row.delta(),category,reference,kind,warning,duplicate||mismatch));
            if(!mismatch&&!duplicate){
                if(!reference.isEmpty())refs.add(reference);else unreferenced.add(key);
                exact.add(key);amounts.add(key.day+"|"+key.delta);
            }
        }
        return out;
    }
    @PostMapping("/imports/preview")
    List<Candidate> preview(Principal p,@PathVariable UUID workspaceId,@RequestParam UUID account,
                           @RequestPart MultipartFile file){
        ledger.access(identity.current(p).id(),workspaceId,true);
        return scan(workspaceId,account,file);
    }
    @PostMapping("/imports/confirm")
    @Transactional
    public Map<String,Integer> confirm(Principal p,@PathVariable UUID workspaceId,@RequestParam UUID account,
                      @RequestPart MultipartFile file,@RequestPart @Valid Selection selection){
        UUID user=identity.current(p).id();
        ledger.access(user,workspaceId,true);
        var rows=scan(workspaceId,account,file);
        var selected=new HashSet<Integer>();
        for(Pick pick:selection.picks()){
            if(pick.row()<1||pick.row()>rows.size()||!selected.add(pick.row()))throw bad("Invalid selection.");
            Candidate row=rows.get(pick.row()-1);
            if(row.blocked||(!row.warning.isEmpty()&&!Boolean.TRUE.equals(pick.reviewed)))
                throw new Problem(409,"Selection changed or duplicates found. Preview the file again.");
            String label=ledger.known(workspaceId,row.kind,pick.category);
            var id=post(user,workspaceId,account,row.kind,row.day,row.delta.abs(),row.note,label);
            String merchant=normalize(row.note);
            db.sql("""
                INSERT INTO import_marker(workspace_id,account_id,entry_id,bank_ref,merchant,posted_on,delta)
                VALUES(?,?,?,nullif(?,''),?,?,?)
                """).params(workspaceId,account,id,row.reference,merchant,row.day,row.delta).update();
            if(Boolean.TRUE.equals(pick.remember))db.sql("""
                INSERT INTO label_rule(workspace_id,kind,merchant,category) VALUES(?,?,?,?)
                ON CONFLICT(workspace_id,kind,merchant) DO UPDATE SET category=excluded.category
                """).params(workspaceId,row.kind,merchant,label).update();
        }
        return Map.of("count",selected.size());
    }
    private UUID post(UUID user,UUID wid,UUID account,String kind,LocalDate day,BigDecimal amount,String note,String label){
        var request=new LedgerApi.NewEntry(account,null,null,null,kind,amount,label,note,day,null,null);
        return ledger.add(user,wid,UUID.randomUUID(),request).id();
    }

    record Recurring(@NotNull UUID accountId,@NotNull @Pattern(regexp="INCOME|EXPENSE") String kind,
                @NotNull @Positive @Digits(integer=10,fraction=2) BigDecimal amount,
                @NotBlank @Size(max=40) String category,@NotBlank @Size(max=120) @Pattern(regexp="[^\\p{Cntrl}]+") String note,
                @NotNull LocalDate due,@NotNull Integer intervalMonths){}
    record Bill(UUID id,UUID accountId,String kind,BigDecimal amount,String category,String note,LocalDate anchor,
                LocalDate due,int intervalMonths,boolean possibleMatch){}
    record Decision(@NotNull LocalDate due,@NotNull @Pattern(regexp="POST|SKIP|STOP") String action){}
    private List<Bill> items(UUID wid){
        return db.sql("""
          SELECT r.id,r.account_id,r.kind,r.amount,r.category,r.note,r.anchor,r.due,r.interval_months,
           EXISTS(SELECT FROM ledger_history h WHERE h.workspace_id=r.workspace_id AND h.account_id=r.account_id
            AND NOT h.reversed AND h.kind=r.kind AND h.posted_on=r.due AND h.amount::numeric=r.amount) possible_match
          FROM recurring_item r WHERE r.workspace_id=? AND active ORDER BY due,note
          """).param(wid).query(Bill.class).list();
    }
    @GetMapping("/recurring")
    List<Bill> bills(Principal p,@PathVariable UUID workspaceId){
        ledger.access(identity.current(p).id(),workspaceId,false);
        return items(workspaceId);
    }
    @PostMapping("/recurring")
    @Transactional
    public void schedule(Principal p,@PathVariable UUID workspaceId,@Valid @RequestBody Recurring r){
        ledger.access(identity.current(p).id(),workspaceId,true);
        if(!Set.of(1,12).contains(r.intervalMonths)||r.due.getYear()<1900||r.due.isAfter(LocalDate.now(clock).plusYears(10)))
            throw bad("Choose monthly or yearly and a valid first due date.");
        if(ledger.accounts(workspaceId).stream().noneMatch(a->a.id().equals(r.accountId)))throw bad("Unknown account.");
        String label=ledger.known(workspaceId,r.kind,r.category);
        var current=items(workspaceId);
        if(current.stream().anyMatch(b->b.accountId.equals(r.accountId)&&b.kind.equals(r.kind)
                &&normalize(b.note).equals(normalize(r.note))))throw bad("An active schedule already has that name on this account.");
        db.sql("""
          INSERT INTO recurring_item(workspace_id,id,account_id,kind,amount,category,note,anchor,due,interval_months)
          VALUES (?,?,?,?,?,?,?,?,?,?)
          """).params(workspaceId,UUID.randomUUID(),r.accountId,r.kind,r.amount,label,r.note.strip(),r.due,r.due,r.intervalMonths).update();
    }
    @PostMapping("/recurring/{id}")
    @Transactional
    public void resolve(Principal p,@PathVariable UUID workspaceId,@PathVariable UUID id,@Valid @RequestBody Decision r){
        UUID user=identity.current(p).id();
        ledger.access(user,workspaceId,true);
        var item=items(workspaceId).stream().filter(b->b.id.equals(id)).findFirst()
             .orElseThrow(()->new Problem(404,"Schedule unavailable."));
        if(!item.due.equals(r.due))throw new Problem(409,"This occurrence has already been handled.");
        UUID entry=null;
        if(r.action.equals("POST")){
            if(item.possibleMatch)throw new Problem(409,"Check the existing payment before skipping this occurrence.");
            if(item.due.isAfter(LocalDate.now(clock)))throw bad("Wait until the due date.");
            entry=post(user,workspaceId,item.accountId,item.kind,item.due,item.amount,item.note,item.category);
        }
        db.sql("INSERT INTO recurring_resolution(workspace_id,item_id,due,action,entry_id,actor) VALUES(?,?,?,?,?,?)")
            .params(Arrays.asList(workspaceId,id,item.due,r.action,entry,user)).update();
        db.sql("UPDATE recurring_item SET due=?,active=? WHERE workspace_id=? AND id=?")
            .params(next(item.anchor,item.due,item.intervalMonths),!r.action.equals("STOP"),workspaceId,id).update();
    }
    static LocalDate next(LocalDate anchor,LocalDate due,int interval){
        var m=YearMonth.from(due).plusMonths(interval);
        return m.atDay(Math.min(anchor.getDayOfMonth(),m.lengthOfMonth()));
    }
}
