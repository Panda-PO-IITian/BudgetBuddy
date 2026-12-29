package in.budgetbuddy;

import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import static java.math.BigDecimal.*;
import static java.math.RoundingMode.HALF_UP;
import static in.budgetbuddy.Errors.Problem;

@Service
class Insights {
    private final JdbcClient db;
    private final Clock clock;
    Insights(JdbcClient db,Clock clock){this.db=db;this.clock=clock;}
    record Summary(BigDecimal income,BigDecimal expenses,BigDecimal refunds,BigDecimal net,
                   BigDecimal savings,Map<String,BigDecimal> categories,int records,int reversed){}
    record Month(String period,Summary totals){}
    record Change(String category,BigDecimal before,BigDecimal after,BigDecimal difference,boolean unusual,boolean reviewed){}
    record Pattern(String note,String category,String account,BigDecimal amount,int months){}
    record Forecast(String month,BigDecimal mean,BigDecimal median,BigDecimal meanError,BigDecimal medianError,int trials){}
    record Trends(List<Month> months,List<Change> changes,List<Pattern> repeating,Forecast forecast){}
    record Report(String period,LocalDate asOf,Summary totals,List<Month> months,List<Ledger.Entry> entries){}
    List<Ledger.Entry> rows(UUID wid,LocalDate from,LocalDate to){
        return db.sql("""
            SELECT * FROM ledger_history WHERE workspace_id=? AND posted_on>=? AND posted_on<?
            ORDER BY posted_on,id
            """).params(wid,from,to).query(Ledger.Entry.class).list();
    }
    static Summary summarize(List<Ledger.Entry> rows){
        var cats=new TreeMap<String,BigDecimal>();
        BigDecimal earned=ZERO,spent=ZERO,refunds=ZERO;
        int included=0,voided=0;
        for(var e:rows){
            if(e.reversed()){voided++;continue;}
            BigDecimal a=new BigDecimal(e.amount());
            switch(e.kind()){
                case "INCOME" -> earned=earned.add(a);
                case "EXPENSE" -> {spent=spent.add(a);cats.merge(e.category(),a,BigDecimal::add);}
                case "REFUND" -> {refunds=refunds.add(a);cats.merge(e.category(),a.negate(),BigDecimal::add);}
                default -> {continue;}
            }
            included++;
        }
        BigDecimal net=spent.subtract(refunds);
        return new Summary(earned,spent,refunds,net,earned.subtract(net),cats,included,voided);
    }
    private List<Month> months(List<Ledger.Entry> entries,YearMonth start,int n){
        List<Month> result=new ArrayList<>();
        for(int i=0;i<n;i++){
            var m=start.plusMonths(i);
            result.add(new Month(m.toString(),summarize(entries.stream().filter(e->YearMonth.from(e.postedOn()).equals(m)).toList())));
        }
        return result;
    }
    Report report(UUID wid,String period){
        LocalDate today=LocalDate.now(clock);
        try{
            if(!period.matches("[0-9]{4}(-[0-9]{2})?"))throw new DateTimeException("format");
            boolean year=period.length()==4;
            YearMonth start=YearMonth.parse(year?period+"-01":period);
            if(start.isAfter(YearMonth.from(today))||start.getYear()<1900)throw new DateTimeException("range");
            int n=!year?1:start.getYear()==today.getYear()?today.getMonthValue():12;
            var rows=rows(wid,start.atDay(1),start.plusMonths(n).atDay(1));
            return new Report(period,today,summarize(rows),months(rows,start,n),rows);
        }catch(DateTimeException ex){throw new Problem(400,"Choose a past or current year or month.");}
    }
    static BigDecimal mean(List<BigDecimal> samples){
        return samples.stream().reduce(ZERO,BigDecimal::add).divide(valueOf(samples.size()),2,HALF_UP);
    }
    static BigDecimal median(List<BigDecimal> samples){
        var sorted=samples.stream().sorted().toList();int n=sorted.size();
        return sorted.get((n-1)/2).add(sorted.get(n/2)).divide(TWO,2,HALF_UP);
    }
    // Score on month t using only t-3, t-2 and t-1. Never bridge gaps.
    static Forecast forecast(List<Month> months,YearMonth now){
        var errors=new ArrayList<BigDecimal>();var other=new ArrayList<BigDecimal>();
        BigDecimal avg=null,med=null;
        for(int t=3;t<=months.size();t++){
            var sample=months.subList(t-3,t).stream().map(Month::totals).filter(s->s.records>0).map(Summary::net).toList();
            if(sample.size()!=3)continue;
            if(t==months.size()){avg=mean(sample);med=median(sample);}
            else if(months.get(t).totals.records>0){
                var actual=months.get(t).totals.net;
                errors.add(mean(sample).subtract(actual).abs());
                other.add(median(sample).subtract(actual).abs());
            }
        }
        return new Forecast(now.toString(),avg,med,errors.isEmpty()?null:mean(errors),other.isEmpty()?null:mean(other),errors.size());
    }
    Trends trends(UUID wid){
        var now=YearMonth.now(clock);
        var rows=rows(wid,now.minusMonths(12).atDay(1),now.atDay(1));
        var history=months(rows,now.minusMonths(12),12);
        var prev=history.get(10).totals;var last=history.get(11).totals;
        var reviewed=db.sql("SELECT category FROM trend_review WHERE workspace_id=? AND period=?")
            .params(wid,now.minusMonths(1).atDay(1)).query(String.class).list();
        List<Change> changes=new ArrayList<>();
        var names=new TreeSet<>(last.categories.keySet());names.addAll(prev.categories.keySet());
        if(prev.records>0&&last.records>0)for(String name:names){
            var a=prev.categories.getOrDefault(name,ZERO);var b=last.categories.getOrDefault(name,ZERO);
            boolean flag=b.subtract(a).compareTo(valueOf(500))>=0 && b.compareTo(a.multiply(valueOf(1.5)))>=0;
            changes.add(new Change(name,a,b,b.subtract(a),flag,reviewed.contains(name)));
        }
        changes.sort(Comparator.comparing((Change c)->c.difference.abs()).reversed());
        var repeats=new TreeMap<String,Set<YearMonth>>();var latest=new HashMap<String,Ledger.Entry>();
        for(var e:rows){
            if(e.reversed()||!e.kind().equals("EXPENSE")||e.note().isBlank()||e.postedOn().isBefore(now.minusMonths(6).atDay(1)))continue;
            String key=e.accountId()+"|"+e.amount()+"|"+CaptureApi.normalize(e.note());
            repeats.computeIfAbsent(key,k->new HashSet<>()).add(YearMonth.from(e.postedOn()));
            latest.put(key,e);
        }
        List<Pattern> patterns=new ArrayList<>();
        repeats.forEach((key,dates)->{
            var e=latest.get(key);
            if(dates.size()>=3)patterns.add(new Pattern(e.note(),e.category(),e.accountName(),new BigDecimal(e.amount()),dates.size()));
        });
        return new Trends(history.subList(6,12),changes,patterns,forecast(history,now));
    }
    // Stable IDs. The group is self-selected. Income bands are per person.
    record Group(String name,int size,int income,int people,int housing){}
    static final List<Group> GROUPS=List.of(
        new Group("Student · 18–24 · hostel · metro · under ₹15k",48,10000,1,18),
        new Group("Salaried · 25–34 · renting · metro · ₹25k–50k",60,36000,1,30),
        new Group("Family of 3 · 35–44 · renting · city · ₹15k–25k",40,21000,3,24),
        new Group("Self-employed · 35–54 · own home · town · ₹25k–50k",36,35000,1,9),
        new Group("Retired · 60+ · renting · metro · under ₹15k",18,13000,1,32),
        new Group("Retired · 60+ · own home · town · ₹15k–25k",50,20000,1,9),
        new Group("Student · 18–24 · with family · town · under ₹15k",56,8000,1,0),
        new Group("Salaried · 18–24 · shared flat · city · ₹15k–25k",52,20000,1,22),
        new Group("Family of 4 · 45–54 · own home · metro · ₹25k–50k",52,30000,4,14),
        new Group("Self-employed · 25–34 · renting · city · ₹50k+",42,65000,1,23));
    static List<String> groupNames(){return GROUPS.stream().map(Group::name).toList();}
    static final List<String> CATS=List.of("Food","Transport","Entertainment","Housing","Health","Education","Shopping","Other","Total");
    record Peer(String category,BigDecimal mine,BigDecimal average,BigDecimal median,
                BigDecimal mineShare,BigDecimal averageShare,BigDecimal medianShare){}
    record Comparison(String month,boolean suppressed,Integer count,List<Peer> categories){}
    record Stats(String category,BigDecimal average,BigDecimal median,BigDecimal averageShare,BigDecimal medianShare){}
    static Group group(int i){
        if(i<0||i>=GROUPS.size())throw new Problem(400,"Select a comparison group.");
        return GROUPS.get(i);
    }
    static BigDecimal percent(BigDecimal a,BigDecimal b){
        return a==null||b.signum()<=0?null:a.multiply(valueOf(100)).divide(b,2,HALF_UP);
    }
    static Map<String,BigDecimal> normalized(Summary own){
        var amounts=new HashMap<String,BigDecimal>();
        own.categories.forEach((key,v)->{
            var cat=CATS.stream().filter(c->!c.equals("Total")&&c.equalsIgnoreCase(key)).findFirst().orElse("Other");
            amounts.merge(cat,v,BigDecimal::add);
        });
        amounts.put("Total",own.net);
        return amounts;
    }
    static List<Stats> examples(int index){
        var g=group(index);
        if(g.size<30)return List.of();
        var rng=new Random(82611L+index);
        var money=new LinkedHashMap<String,List<BigDecimal>>();
        var ratios=new HashMap<String,List<BigDecimal>>();
        int[] weights={22,9,6,g.housing,5,6,10,4};
        for(int i=0;i<g.size;i++){
            int income=g.income*(90+rng.nextInt(21))/100,total=0;
            for(int j=0;j<CATS.size();j++){
                String c=CATS.get(j);
                int v=j==weights.length?total:income*weights[j]*(50+rng.nextInt(101))/10000;
                total+=v;
                money.computeIfAbsent(c,k->new ArrayList<>()).add(valueOf(v));
                ratios.computeIfAbsent(c,k->new ArrayList<>()).add(percent(valueOf(v),valueOf(income)));
            }
        }
        return CATS.stream().map(c->new Stats(c,mean(money.get(c)),median(money.get(c)),
            mean(ratios.get(c)),median(ratios.get(c)))).toList();
    }
    LocalDate completed(){return YearMonth.now(clock).minusMonths(1).atDay(1);}
    int participation(UUID wid){
        return db.sql("SELECT DISTINCT cohort FROM community_sample WHERE workspace_id=? AND period=?")
            .params(wid,completed()).query(Integer.class).optional().orElse(-1);
    }
    void contribute(UUID user,UUID wid,int index,String month,boolean join){
        var period=completed();
        if(!YearMonth.from(period).toString().equals(month))throw new Problem(409,"Refresh for the new month.");
        db.sql("DELETE FROM community_sample WHERE period<?").param(period).update();
        if(!join){
            db.sql("DELETE FROM community_sample WHERE user_id=? AND period=?").params(user,period).update();
            return;
        }
        if(group(index).people!=1)throw new Problem(400,"Only individual profiles can contribute.");
        if(participation(wid)!=-1)throw new Problem(409,"Withdraw your existing contribution first.");
        var own=report(wid,month).totals;
        if(own.income.signum()<=0||own.expenses.signum()<=0)
            throw new Problem(400,"Record both income and spending for the last completed month first.");
        var values=normalized(own);
        for(String c:CATS){
            var amount=values.getOrDefault(c,ZERO);
            db.sql("INSERT INTO community_sample(user_id,workspace_id,period,cohort,category,amount,share) VALUES(?,?,?,?,?,?,?)")
                .params(user,wid,period,index,c,amount.setScale(-2,HALF_UP).min(valueOf(200000)).max(valueOf(-200000)),
                    percent(amount,own.income).setScale(0,HALF_UP).min(valueOf(200)).max(valueOf(-200))).update();
        }
    }
    List<Stats> community(LocalDate period,int index){
        // Atomic release prevents viewers from differencing successive averages.
        db.sql("""
            INSERT INTO community_release
            SELECT period,cohort,category, round(avg(amount),-2),
              round((percentile_cont(0.5) WITHIN GROUP (ORDER BY amount))::numeric,-2),
              round(avg(share)),round((percentile_cont(0.5) WITHIN GROUP (ORDER BY share))::numeric)
            FROM community_sample WHERE period=? AND cohort=?
            GROUP BY period,cohort,category HAVING count(DISTINCT user_id)>=30
            ORDER BY category ON CONFLICT DO NOTHING
            """).params(period,index).update();
        return db.sql("""
            SELECT category,average,median,average_share,median_share FROM community_release
            WHERE period=? AND cohort=?
            """).params(period,index).query(Stats.class).list();
    }
    Comparison compare(UUID wid,int index,int people,boolean real){
        var g=group(index);
        if(people<1||people>30)throw new Problem(400,"Choose 1 to 30 people.");
        LocalDate start=completed();
        String period=YearMonth.from(start).toString();
        var stats=real?community(start,index):examples(index);
        if(stats.size()!=CATS.size())return new Comparison(period,true,null,List.of());
        var own=report(wid,period).totals;
        var values=normalized(own);
        var data=new ArrayList<Peer>();
        for(var c:CATS){
            var s=stats.stream().filter(t->t.category.equals(c)).findFirst().orElseThrow();
            var amount=own.records==0?null:values.getOrDefault(c,ZERO);
            data.add(new Peer(c,amount==null?null:amount.divide(valueOf(people),2,HALF_UP),
                s.average,s.median,percent(amount,own.income),s.averageShare,s.medianShare));
        }
        return new Comparison(period,false,real?null:g.size,data);
    }
}
