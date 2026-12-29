package in.budgetbuddy;

import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import static in.budgetbuddy.Errors.Problem;

@Service
class Ledger {
    record Space(UUID id, String name, String role, boolean household) {}
    record Account(UUID id, String name, String balance) {}
    record Entry(UUID id, UUID accountId, String accountName, String kind, String category,
                 String note, LocalDate postedOn, String amount, String delta, UUID destinationId,
                 String destinationName, UUID refundOf, UUID replaces, boolean reversed,
                 String reversalReason,String refundable) {}
    record Overview(Space workspace, LocalDate today, String month, String income, String expenses,
                    String surplus, List<Account> accounts, List<Entry> entries,
                    Map<String,List<String>> labels,Map<String,List<String>> customLabels,List<Budget> budgets) {}
    record Budget(String category,String cap,int warnAt,String spent,String remaining,String state) {}
    private static final BigDecimal ZERO=new BigDecimal("0.00");
    private static final tools.jackson.databind.json.JsonMapper JSON=tools.jackson.databind.json.JsonMapper.builder().build();
    record Receipt(UUID id, boolean replayed) {}

    private final JdbcClient db;
    private final Clock clock;

    Ledger(JdbcClient db, Clock clock) {
        this.db = db;
        this.clock = clock;
    }

    private static final String SPACES = """
        SELECT w.id, w.name, m.role, w.household FROM workspace w
        JOIN membership m ON m.workspace_id=w.id WHERE m.user_id=?
        """;

    List<Space> spaces(UUID user) {
        return db.sql(SPACES + " ORDER BY w.household,w.created_at, w.id").param(user).query(Space.class).list();
    }

    Space access(UUID user,UUID wid,boolean write) {
        // Lock before checking available refunds, prior versions and expected balances.
        Space s=db.sql(SPACES+" AND w.id=?"+(write?" FOR UPDATE OF w,m":""))
            .params(user,wid).query(Space.class).optional()
            .orElseThrow(()->new Problem(404,"Workspace unavailable."));
        if(write&&s.role.equals("VIEWER")) throw new Problem(403,"Read-only workspace.");
        return s;
    }

    List<Account> accounts(UUID wid) {
        return db.sql("""
            SELECT a.id,a.name,COALESCE(SUM(p.amount) FILTER (WHERE e.reversed_at IS NULL),0.00)::text AS balance
            FROM account a LEFT JOIN posting p ON p.workspace_id=a.workspace_id AND p.account_id=a.id
            LEFT JOIN ledger_entry e ON e.workspace_id=p.workspace_id AND e.id=p.entry_id
            WHERE a.workspace_id=? GROUP BY a.id,a.name ORDER BY a.name
            """).param(wid).query(Account.class).list();
    }

    private Account account(List<Account> accounts,UUID id) {
        return accounts.stream().filter(a->a.id.equals(id)).findFirst()
            .orElseThrow(()->new Problem(404,"Account unavailable."));
    }

    private Entry entry(UUID wid, UUID id) {
        return db.sql("SELECT * FROM ledger_history WHERE workspace_id=? AND id=?")
            .params(wid,id).query(Entry.class).optional()
            .orElseThrow(()->new Problem(404,"Transaction unavailable."));
    }

    private LocalDate period(String month) {
        try {
            YearMonth m=month==null?YearMonth.now(clock):YearMonth.parse(month);
            if(m.getYear()<1900||m.isAfter(YearMonth.now(clock))) throw new Problem(400,"Choose a past or current month.");
            return m.atDay(1);
        } catch(DateTimeException ex) { throw new Problem(400,"Use a year and month."); }
    }

    private static final Map<String,List<String>> DEFAULTS=Map.of(
        "EXPENSE",List.of("Food","Transport","Housing","Shopping","Health","Education"),
        "INCOME",List.of("Salary","Freelance","Pocket money"));
    List<String> labels(UUID wid,String kind) {
        List<String> names=new ArrayList<>(DEFAULTS.get(kind));
        names.addAll(db.sql("SELECT name FROM custom_label WHERE workspace_id=? AND kind=? ORDER BY lower(name),name")
            .params(wid,kind).query(String.class).list());
        names.add("Other");
        return names;
    }
    @Transactional
    public void removeLabel(UUID user,UUID wid,LedgerApi.Label r) {
        access(user,wid,true);
        String name=r.name().strip();
        if(db.sql("SELECT EXISTS(SELECT 1 FROM recurring_item WHERE workspace_id=? AND kind=? AND category=? AND active)")
            .params(wid,r.kind(),name).query(Boolean.class).single())
            throw new Problem(409,"Stop the recurring schedule that uses this label before removing it.");
        if(r.kind().equals("EXPENSE") && db.sql("SELECT EXISTS(SELECT 1 FROM monthly_budget WHERE workspace_id=? AND category=? AND month_start>=?)")
            .params(wid,name,LocalDate.now(clock).withDayOfMonth(1)).query(Boolean.class).single())
            throw new Problem(409,"Remove the current budget for this category first.");
        if(db.sql("DELETE FROM custom_label WHERE workspace_id=? AND kind=? AND name=?")
            .params(wid,r.kind(),name).update()!=1)
            throw new Problem(404,"Custom label unavailable.");
    }
    String known(UUID wid,String kind,String name) {
        return labels(wid,kind).stream().filter(s->s.equalsIgnoreCase(name)).findFirst()
            .orElseThrow(()->new Problem(400,"Create this category or income source first."));
    }
    @Transactional
    public void label(UUID user,UUID wid,LedgerApi.Label r) {
        access(user,wid,true);
        String name=r.name().strip();
        if(labels(wid,r.kind()).stream().anyMatch(s->s.equalsIgnoreCase(name)))
            throw new Problem(409,"That label already exists.");
        db.sql("INSERT INTO custom_label(workspace_id,kind,name) VALUES (?,?,?) ON CONFLICT DO NOTHING")
            .params(wid,r.kind(),name).update();
    }
    @Transactional
    public void budget(UUID user,UUID wid,LedgerApi.Limit r) {
        access(user,wid,true);
        LocalDate month=period(r.month());
        String category=r.category().strip();
        if(Boolean.TRUE.equals(r.remove())) {
            db.sql("DELETE FROM monthly_budget WHERE workspace_id=? AND month_start=? AND category=?")
                .params(wid,month,category).update();
            return;
        }
        if(!category.isEmpty() && !db.sql("SELECT EXISTS(SELECT 1 FROM monthly_budget WHERE workspace_id=? AND month_start=? AND category=?)")
            .params(wid,month,category).query(Boolean.class).single())
            category=known(wid,"EXPENSE",category);
        if(r.cap()==null) throw new Problem(400,"Enter a limit.");
        db.sql("""
            INSERT INTO monthly_budget(workspace_id,month_start,category,cap,warn_at) VALUES (?,?,?,?,?)
            ON CONFLICT (workspace_id,month_start,category) DO UPDATE SET cap=excluded.cap,warn_at=excluded.warn_at
            """).params(wid,month,category,r.cap(),r.warnAt()).update();
    }
    private List<Budget> budgets(UUID wid,LocalDate start,Map<String,BigDecimal> spend) {
        return db.sql("SELECT * FROM monthly_budget WHERE workspace_id=? AND month_start=? ORDER BY category")
            .params(wid,start).query((rs,i)->{
                String name=rs.getString("category");
                int warn=rs.getInt("warn_at");
                BigDecimal cap=rs.getBigDecimal("cap"),used=spend.getOrDefault(name,ZERO);
                BigDecimal remaining=cap.subtract(used);
                String state=remaining.signum()<0?"OVER":used.signum()<=0?"OK":
                    remaining.signum()==0?"FULL":used.compareTo(cap.multiply(BigDecimal.valueOf(warn,2)))>=0?"WARN":"OK";
                return new Budget(name,cap.toPlainString(),warn,used.toPlainString(),remaining.toPlainString(),state);
            }).list();
    }

    @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
    public Overview overview(UUID user,UUID wid,String month) {
        Space space=access(user,wid,false);
        LocalDate start=period(month);
        var entries=db.sql("""
            SELECT * FROM ledger_history WHERE workspace_id=? AND posted_on>=? AND posted_on<?
            ORDER BY posted_on DESC,created_at DESC,id DESC
            """).params(wid,start,start.plusMonths(1)).query(Entry.class).list();
        Map<String,BigDecimal> spend=new HashMap<>();
        BigDecimal income=ZERO;
        for(Entry e:entries) {
            if(e.reversed) continue;
            BigDecimal delta=new BigDecimal(e.delta);
            if(e.kind.equals("INCOME")) income=income.add(delta);
            if(e.kind.equals("EXPENSE")||e.kind.equals("REFUND")) {
                spend.merge(e.category,delta.negate(),BigDecimal::add);
                spend.merge("",delta.negate(),BigDecimal::add);
            }
        }
        BigDecimal expenses=spend.getOrDefault("",ZERO);
        var choices=Map.of("INCOME",labels(wid,"INCOME"),"EXPENSE",labels(wid,"EXPENSE"));
        var custom=new HashMap<String,List<String>>();
        choices.forEach((kind,list)->custom.put(kind,list.subList(DEFAULTS.get(kind).size(),list.size()-1)));
        return new Overview(space,LocalDate.now(clock),YearMonth.from(start).toString(),income.toPlainString(),
            expenses.toPlainString(),income.subtract(expenses).toPlainString(),accounts(wid),entries,
            choices,custom,budgets(wid,start,spend));
    }
    private void voidEntry(UUID user,UUID wid,Entry e,String reason) {
        if(e.reversed) throw new Problem(409,"Transaction already reversed. Refresh the workspace.");
        if(e.refundable!=null&&!e.refundable.equals(e.amount))
            throw new Problem(409,"Reverse linked refunds before changing this purchase.");
        db.sql("UPDATE ledger_entry SET reversed_at=now(),reversed_by=?,reversal_reason=? WHERE workspace_id=? AND id=?")
            .params(user,reason,wid,e.id).update();
    }
    @Transactional
    public void reverse(UUID user,UUID wid,UUID id,String reason) {
        access(user,wid,true);
        voidEntry(user,wid,entry(wid,id),reason);
    }
    private void post(UUID wid,UUID id,UUID account,BigDecimal delta) {
        db.sql("INSERT INTO posting(workspace_id,entry_id,account_id,amount) VALUES (?,?,?,?)")
            .params(wid,id,account,delta).update();
    }
    @Transactional
    public Receipt add(UUID user,UUID wid,UUID key,LedgerApi.NewEntry r) {
        access(user,wid,true);
        var wallets=accounts(wid);
        Account from=account(wallets,r.accountId());
        String payload=JSON.writeValueAsString(r);
        var previous=db.sql("""
            SELECT id,request_data=CAST(? AS jsonb) AS same FROM ledger_entry
            WHERE workspace_id=? AND created_by=? AND request_key=?
            """).params(payload,wid,user,key).query((rs,i)->{
                if(!rs.getBoolean("same")) throw new Problem(409,"Request already used with different details.");
                return new Receipt(rs.getObject("id",UUID.class),true);
            }).optional();
        if(previous.isPresent()) return previous.get();
        LocalDate today=LocalDate.now(clock),day=r.postedOn()==null?today:r.postedOn();
        if(day.isAfter(today)||day.getYear()<1900) throw new Problem(400,"Choose a valid date through today.");
        String kind=r.kind(),note=r.note()==null?"":r.note().strip();
        if(kind.equals("TRANSFER")!=(r.destinationId()!=null)||kind.equals("REFUND")!=(r.refundOf()!=null))
            throw new Problem(400,"Invalid transaction links.");
        if(!kind.equals("ADJUSTMENT")&&(r.amount()==null||r.actualBalance()!=null||r.expectedBalance()!=null))
            throw new Problem(400,"Enter the transaction amount.");
        Entry original=r.replaces()==null?null:entry(wid,r.replaces());
        if(original!=null) {
            if(!kind.equals(original.kind)||kind.equals("REFUND")||kind.equals("ADJUSTMENT"))
                throw new Problem(400,"Reverse and re-enter this type of transaction.");
            voidEntry(user,wid,original,"Replaced by an edit");
        }
        BigDecimal delta=r.amount();
        String category;
        switch(kind) {
            case "ADJUSTMENT" -> {
                if(r.expectedBalance()==null||r.actualBalance()==null||r.amount()!=null||note.isBlank()||!day.equals(today))
                    throw new Problem(400,"Reconcile today with an actual balance and a reason.");
                if(r.expectedBalance().compareTo(new BigDecimal(from.balance))!=0)
                    throw new Problem(409,"Balance changed. Refresh and check it again.");
                delta=r.actualBalance().subtract(r.expectedBalance());
                if(delta.signum()==0||delta.precision()-delta.scale()>17)
                    throw new Problem(400,"The difference must be nonzero and fit the account.");
                category="Reconciliation";
            }
            case "TRANSFER" -> {
                account(wallets,r.destinationId());
                if(r.accountId().equals(r.destinationId())) throw new Problem(400,"Choose different accounts.");
                category="Transfer";
                delta=delta.negate();
            }
            case "REFUND" -> {
                Entry purchase=entry(wid,r.refundOf());
                if(purchase.reversed||purchase.refundable==null||day.isBefore(purchase.postedOn)||
                   delta.compareTo(new BigDecimal(purchase.refundable))>0)
                    throw new Problem(400,"Check the purchase date and remaining refundable amount.");
                category=purchase.category;
            }
            default -> {
                if(r.category()==null) throw new Problem(400,"Choose a label.");
                category=original!=null && original.category.equals(r.category()) ? original.category : known(wid,kind,r.category().strip());
                if(kind.equals("EXPENSE")) delta=delta.negate();
            }
        }
        UUID id=UUID.randomUUID();
        db.sql("""
            INSERT INTO ledger_entry(workspace_id,id,created_by,request_key,kind,category,note,posted_on,
                                     request_data,replaces,refund_of)
            VALUES (?,?,?,?,?,?,?,?,CAST(? AS jsonb),?,?)
            """).params(Arrays.asList(wid,id,user,key,kind,category,note,day,payload,r.replaces(),r.refundOf())).update();
        post(wid,id,from.id,delta);
        if(kind.equals("TRANSFER")) post(wid,id,r.destinationId(),delta.negate());
        return new Receipt(id,false);
    }
}
