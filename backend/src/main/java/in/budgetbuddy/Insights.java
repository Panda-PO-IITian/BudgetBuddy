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
    record Group(String name,int size,int base){}
    record Peer(String category,BigDecimal mine,BigDecimal average,BigDecimal median){}
    record Comparison(String month,boolean suppressed,Integer count,List<Peer> categories){}
    static final List<Group> GROUPS=List.of(
        new Group("Individual · 18–24 · under ₹25k · North",48,3800),
        new Group("Individual · 25–34 · ₹25k–50k · South",60,5800),
        new Group("Household of 3 · 35–44 · ₹50k–1L · West",40,8700),
        new Group("Household of 4 · 45–54 · ₹50k–1L · East",36,9400),
        new Group("Individual · 55+ · under ₹25k · East",18,4700));
    static List<String> groupNames(){return GROUPS.stream().map(Group::name).toList();}
    // Only fixed fictional cohorts. No identifiers, real peer data or intersections.
    Comparison compare(UUID wid,int index){
        if(index<0||index>=GROUPS.size())throw new Problem(400,"Select an example group.");
        var g=GROUPS.get(index);
        String period=YearMonth.now(clock).minusMonths(1).toString();
        if(g.size<30)return new Comparison(period,true,null,List.of());
        var own=report(wid,period).totals;
        var data=new ArrayList<Peer>();var rng=new Random(82611L+index);
        int j=0;
        for(String category:List.of("Food","Transport","Housing","Health","Education","Shopping","Other")){
            var sample=new ArrayList<BigDecimal>();
            int scale=new int[]{100,40,145,16,33,47,25}[j++];
            for(int person=0;person<g.size;person++){
                int total=rng.nextInt(6)==0?0:g.base*scale*(50+rng.nextInt(101))/10000;
                sample.add(valueOf(total));
            }
            data.add(new Peer(category,own.records==0?null:own.categories.getOrDefault(category,ZERO),mean(sample),median(sample)));
        }
        return new Comparison(period,false,g.size,data);
    }
}
