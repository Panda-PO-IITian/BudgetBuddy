package in.budgetbuddy;

import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import static in.budgetbuddy.BuddyLanguage.*;
import static in.budgetbuddy.BuddyApi.*;
import static java.math.BigDecimal.*;

/** Reads the same ledger snapshot and uses the same projections as the other views. */
@Service
class Buddy {
    private final Ledger ledger;
    private final Planner planner;
    private final Insights insights;
    private final Clock clock;
    Buddy(Ledger ledger,Planner planner,Insights insights,Clock clock){
        this.ledger=ledger;this.planner=planner;this.insights=insights;this.clock=clock;
    }
    record Text(String en,String hi){}
    record Fact(Text label,String value,String unit){}
    record Scenario(String mode,int term,String amount,String rate){}
    static class Answer {
        public String topic,period,subject="";
        public Text title,explanation;
        public List<Fact> facts=new ArrayList<>();
        public List<String> choices=List.of();
        public Scenario scenario;
        public String view;
        Answer(String topic,String view,String en,String hi){
            this.topic=topic;this.view=view;title=new Text(en,hi);
        }
        Answer note(String en,String hi){explanation=new Text(en,hi);return this;}
        Answer fact(String en,String hi,Object value,String unit){
            if(value!=null)facts.add(new Fact(new Text(en,hi),value instanceof BigDecimal n?n.toPlainString():value.toString(),unit));
            return this;
        }
        Answer money(String en,String hi,Object v){return fact(en,hi,v,"INR");}
    }
    static Answer clarify(String view,String en,String hi){
        return new Answer("CLARIFY",view,en,hi).note("Edit your question and try again.","अपना सवाल बदलकर फिर पूछें।");
    }
    @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
    public Answer calculate(UUID user,UUID wid,Question input){
        ledger.access(user,wid,false);
        String q=normal(input.question());
        var now=YearMonth.now(clock);
        var kind=intent(q);
        if(kind==Intent.REFUSE)return new Answer("REFUSE","overview","I can only explain your figures.","मैं सिर्फ़ आपके आँकड़े समझा सकता हूँ।")
            .note("I can’t change records, access someone else’s account, promise returns or pick a product.","मैं रिकॉर्ड बदल नहीं सकता, किसी और का खाता नहीं देख सकता और किसी योजना या रिटर्न की गारंटी नहीं दे सकता।");
        if(kind==Intent.INVEST)return invest(q);
        if(kind==Intent.GOAL||input.goal()!=null)return goal(user,wid,q,input.goal(),now);
        if(kind==Intent.TREND){
            if(has(q,"last month|yesterday|next month|अगले महीने|agle mahine|पिछले महीने")||q.matches(".*\\d.*"))
                return clarify("insights","I can estimate spending for the current month only. Ask for a spending forecast.","मैं सिर्फ़ इस महीने का अनुमान लगा सकता हूँ। खर्च का अनुमान पूछें।");
            var f=insights.trends(wid).forecast();
            if(f.mean()==null)return new Answer("EMPTY","insights","Three consecutive months are needed.","लगातार तीन महीनों के रिकॉर्ड चाहिए।")
                .note("Record income or spending in each of the last three completed months.","पिछले तीन पूरे महीनों में हर महीने की आय या खर्च दर्ज करें।");
            var a=new Answer("TREND","insights","Estimated net spending","अनुमानित शुद्ध खर्च")
                .money("Three-month average","तीन महीने का औसत",f.mean()).money("Median","मध्यिका",f.median())
                .money("Mean absolute error","औसत निरपेक्ष त्रुटि",f.meanError()).fact("Past checks","पिछली जाँच",f.trials(),"")
                .note("Based on the previous three complete months. Missing entries can change the estimate.","पिछले तीन पूरे महीनों के आधार पर। अधूरी जानकारी से अनुमान बदल सकता है।");
            a.period=f.month();return a;
        }
        var cats=categories(q,ledger.labels(wid,"EXPENSE"));
        if(kind==Intent.HELP&&cats.isEmpty())
            return clarify("overview","Try asking about spending, a budget, a goal, an FD or a SIP.","खर्च, बजट, लक्ष्य, एफडी या एसआईपी के बारे में पूछें।");
        YearMonth m;
        try{m=period(q,now,input.month()==null?now:YearMonth.parse(input.month()));}
        catch(DateTimeException e){m=null;}
        if(m==null)return clarify("overview","Which single month? Use YYYY-MM or choose a month above.","कौन सा महीना? YYYY-MM लिखें या ऊपर एक महीना चुनें।");
        if(cats.size()>1)return clarify("transactions","Ask about one category at a time.","एक बार में एक श्रेणी के बारे में पूछें।");
        String cat=cats.isEmpty()?"":cats.getFirst();
        var o=ledger.overview(user,wid,m.toString());
        var totals=Insights.summarize(o.entries());
        Answer a;
        if(kind==Intent.BUDGET){
            var budgets=o.budgets().stream().filter(b->b.category().equals(cat)).toList();
            if(budgets.isEmpty()&&cat.isEmpty()&&!o.budgets().isEmpty()){
                a=new Answer("BUDGET","budgets","Remaining by category","हर श्रेणी में बाकी राशि")
                    .note("No overall limit is set. Negative values mean overspending.","कुल सीमा तय नहीं है। ऋणात्मक राशि का मतलब सीमा से अधिक खर्च है।");
                o.budgets().forEach(b->a.money(b.category(),b.category(),b.remaining()));
            }else if(budgets.isEmpty()){
                a=new Answer("EMPTY","budgets","No matching budget for this month.","इस महीने की कोई मिलती हुई सीमा नहीं है।")
                    .note("Check your overall and category limits in Budgets.","बजट में कुल और श्रेणी की सीमा देखें।");
            }else{
                var b=budgets.getFirst();var left=new BigDecimal(b.remaining());
                a=left.signum()<0?new Answer("BUDGET","budgets","Over your limit","सीमा से अधिक खर्च").money("Over by","अतिरिक्त खर्च",left.abs()):
                    new Answer("BUDGET","budgets","Budget remaining","बजट में बाकी").money("Remaining","बाकी",left);
                a.money("Limit","सीमा",b.cap()).money("Net spending","शुद्ध खर्च",b.spent())
                    .note("Limit less recorded spending after refunds.","सीमा में से रिफंड के बाद का खर्च घटाया गया है।");
            }
        }else if(totals.records()==0){
            a=new Answer("EMPTY","transactions","No income or spending recorded.","आय या खर्च दर्ज नहीं है।")
                .note("Try another month or check your transactions.","दूसरा महीना चुनें या अपने लेनदेन देखें।");
        }else{
            if(!cat.isEmpty()){
                a=new Answer("CATEGORY","transactions","Category spending","श्रेणी का खर्च")
                    .money("Net spending","शुद्ध खर्च",totals.categories().getOrDefault(cat,ZERO));
            }else{
                a=new Answer("MONTH","overview","Monthly summary","मासिक सारांश")
                    .money("Net spending","शुद्ध खर्च",o.expenses()).money("Income","आय",o.income())
                    .money("Savings","बचत",o.surplus()).money("Refunds","रिफंड",totals.refunds());
                totals.categories().entrySet().stream().sorted(Map.Entry.<String,BigDecimal>comparingByValue().reversed()
                    .thenComparing(Map.Entry::getKey)).limit(4).forEach(e->a.money(e.getKey(),e.getKey(),e.getValue()));
            }
            a.note("Net spending deducts refunds. Transfers, corrections and reversed entries are excluded.",
                "खर्च में से रिफंड घटाए हैं। ट्रांसफ़र, बैलेंस सुधार और रद्द किए गए लेनदेन शामिल नहीं हैं।");
        }
        a.subject=cat;a.period=m.toString();
        return a.fact("Recorded income, expense and refund entries","आय, खर्च और रिफंड की कुल प्रविष्टियाँ",totals.records(),"");
    }

    private Answer goal(UUID user,UUID wid,String q,String chosen,YearMonth now){
        var plan=planner.read(user,wid,null,null);
        var goals=plan.plan().goals();
        if(goals.isEmpty())return new Answer("EMPTY","goals","Save a goal first.","पहले अपना लक्ष्य सेव करें।")
            .note("Set a target, existing savings and a deadline in Savings goals.","बचत लक्ष्य में कीमत, मौजूदा बचत और समय सीमा भरें।");
        List<String> names=goals.stream().map(PlannerApi.Goal::name).toList();
        var matches=names.stream().filter(n->mentions(q,n)).toList();
        if(matches.isEmpty())matches=names.stream().filter(n->Arrays.stream(normal(n).split(" "))
            .anyMatch(w->w.length()>=3&&!Set.of("the","for","new","and","goal").contains(w)&&mentions(q,w))).toList();
        String name=chosen!=null?chosen:matches.size()==1?matches.getFirst():names.size()==1?names.getFirst():null;
        int idx=name==null?-1:names.indexOf(name);
        if(idx<0){
            var a=clarify("goals","Which saved goal do you mean?","आप किस लक्ष्य की बात कर रहे हैं?");
            a.choices=names;return a;
        }
        var g=goals.get(idx);var p=plan.projections().get(idx);
        int months=p.horizon();
        BigDecimal rate=g.rate(),deposit=g.deposit();
        try{
            var t=terms(q.replace(normal(name)," "));
            if(t.months()!=null)months=t.months();
            if(t.rate()!=null)rate=t.rate();
            if(has(q,"zero growth|no growth|बिना ब्याज|शून्य ब्याज"))rate=ZERO;
            if(t.amount()!=null){
                if(!has(q,"monthly|per month|each month|हर महीने|प्रति माह|mahina|mahine|हर माह")||
                    t.amount().stripTrailingZeros().scale()>0||t.amount().compareTo(valueOf(9999999999L))>0)throw new IllegalArgumentException();
                deposit=t.amount();
            }
            if(months<1||rate.compareTo(valueOf(-50))<0||rate.compareTo(valueOf(30))>0)throw new IllegalArgumentException();
        }catch(IllegalArgumentException|Errors.Problem e){
            return clarify("goals","Try a duration such as 12 months and an annual rate from −50% to 30%. Use whole rupees for a monthly deposit.",
                "12 महीने जैसी अवधि और −50% से 30% तक की वार्षिक दर लिखें। मासिक बचत पूरे रुपयों में लिखें।");
        }
        int lock=g.release()==null?0:GoalMath.months(now,g.release());
        var opening=p.backed();
        var f=GoalMath.project(g.target(),opening,lock,rate,months,deposit,GoalMath.NORMAL);
        var baseline=GoalMath.project(g.target(),opening,lock,ZERO,months,deposit,GoalMath.NORMAL);
        var room=plan.history().capacity();
        if(room!=null)for(int i=0;i<idx;i++)room=room.subtract(plan.projections().get(i).allocated()).max(ZERO);
        BigDecimal gap=room==null?null:f.needed().subtract(room).max(ZERO);
        Answer a=gap==null?new Answer("GOAL","goals","Required monthly saving","ज़रूरी मासिक बचत"):
            gap.signum()>0?new Answer("GOAL","goals","The monthly target exceeds your estimated room.","ज़रूरी मासिक बचत अनुमानित क्षमता से अधिक है।"):
            new Answer("GOAL","goals","The monthly target fits your estimate.","ज़रूरी मासिक बचत अनुमानित क्षमता में है।");
        a.subject=name;
        a.money("Required per month","हर महीने ज़रूरी",f.needed()).money("Estimated room per month","अनुमानित मासिक क्षमता",room)
            .money("Monthly shortfall","मासिक कमी",gap).money("At zero growth per month","बिना ब्याज मासिक बचत",baseline.needed())
            .money("Target","लक्ष्य",g.target()).money("Backed savings today","आज उपलब्ध बचत",opening)
            .fact("Months from now","आज से महीने",months,"").fact("Assumed annual growth","अनुमानित वार्षिक वृद्धि",rate,"%")
            .money("Monthly deposit tested","जाँची गई मासिक बचत",deposit)
            .fact("Months at that deposit","इस बचत पर महीने",f.months(),"")
            .fact("Recorded months out of six","छह में से दर्ज महीने",plan.history().coverage(),"");
        if(months<600)a.money("Monthly with one extra month","एक और महीना मिलने पर मासिक बचत",
            GoalMath.project(g.target(),opening,lock,rate,months+1,deposit,GoalMath.NORMAL).needed());
        if(lock>0)a.fact("Opening funds unlock in months","पहली राशि मिलने तक महीने",lock,"");
        String en="Only opening savings grow. Deposits arrive at month end. ";
        String hi="सिर्फ़ शुरुआती बचत पर वृद्धि है। जमा महीने के अंत में होती है। ";
        if(f.months()==null){en+="The tested deposit misses the target within 600 months. ";hi+="इस जमा से 600 महीनों में लक्ष्य पूरा नहीं हुआ। ";}
        return a.note(en+(room==null?"At least three recorded months are needed to estimate affordability.":"Room reflects past savings after commitments and higher priorities."),
            hi+(room==null?"क्षमता जानने के लिए कम से कम तीन महीनों के रिकॉर्ड चाहिए।":"क्षमता में नियमित खर्च और अधिक प्राथमिकता वाले लक्ष्य घटाए गए हैं।"));
    }

    private Answer invest(String q){
        var prompt=clarify("investments","Include FD or SIP, an amount, an annual rate and a term. Try “FD ₹1 lakh at 7% for 1 year”.",
            "एफडी या एसआईपी, राशि, सालाना दर और अवधि लिखें। जैसे “एफडी ₹1 लाख पर 7% से 1 साल”।");
        if(fd(q)==sip(q))return prompt;
        boolean fixed=fd(q);
        try{
            var t=terms(q);
            if(t.amount()==null||t.rate()==null||t.months()==null||t.months()>300)return prompt;
            var mode=fixed?InvestmentMath.Mode.FD:InvestmentMath.Mode.SIP;
            var in=new InvestmentMath.Inputs(mode,t.months(),t.months(),fixed?t.amount():ZERO,fixed?ZERO:t.amount(),
                t.rate(),t.rate().min(valueOf(-10)),ZERO,t.rate(),4,false,false,ZERO,0,ZERO,
                null,null,null,null,null,null,null);
            var end=InvestmentMath.simulate(in).end();
            var a=new Answer("INVEST","investments",fixed?"FD maturity estimate":"SIP value estimate",
                fixed?"एफडी की अनुमानित परिपक्वता राशि":"एसआईपी का अनुमानित मूल्य");
            a.scenario=new Scenario(mode.name(),t.months(),t.amount().toPlainString(),t.rate().toPlainString());
            return a.money("Estimated value","अनुमानित मूल्य",end.value()).money("Total contributions","कुल जमा",end.paid())
                .money("Estimated gain or loss","अनुमानित लाभ या हानि",end.gain())
                .money(fixed?"Initial deposit":"Monthly SIP",fixed?"पहली जमा":"मासिक एसआईपी",t.amount())
                .fact("Assumed annual rate","अनुमानित वार्षिक दर",t.rate(),"%").fact("Months","महीने",t.months(),"")
                .note(fixed?"Quarterly compounding, no early withdrawal or tax. Uses your rate, not a bank quote.":
                    "Month-end contributions at a constant assumed return, before tax. Actual returns can vary and losses are possible.",
                    fixed?"तिमाही चक्रवृद्धि। कर या समय से पहले निकासी शामिल नहीं है। दर आपकी दी हुई है।":
                    "हर महीने के अंत में जमा और स्थिर अनुमानित दर। कर शामिल नहीं है। वास्तविक रिटर्न बदल सकता है और नुकसान संभव है।");
        }catch(IllegalArgumentException|Errors.Problem e){return prompt;}
    }
}
