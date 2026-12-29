package in.budgetbuddy;

import java.math.BigDecimal;
import java.text.Normalizer;
import java.time.YearMonth;
import java.util.*;
import java.util.regex.*;
import static java.util.Locale.ROOT;

/** Closed vocabulary. Text is input to a classifier, never an executable instruction. */
final class BuddyLanguage {
    enum Intent { MONTH, BUDGET, GOAL, INVEST, TREND, HELP, REFUSE }
    private static final String BEFORE="(?<![\\p{L}\\p{M}\\d])", AFTER="(?![\\p{L}\\p{M}\\d])";
    static String normal(String text) {
        String s=Normalizer.normalize(text,Normalizer.Form.NFKC).toLowerCase(ROOT);
        for(int i=0;i<10;i++)s=s.replace((char)('०'+i),(char)('0'+i));
        return s.replaceAll("\\s+"," ").strip();
    }
    static boolean has(String q,String pattern){
        return Pattern.compile(BEFORE+"(?:"+pattern+")"+AFTER).matcher(q).find();
    }
    static boolean mentions(String q,String label){return has(q,Pattern.quote(normal(label)));}
    static final Map<String,String> CATEGORY=Map.of(
        "Food","groceries|grocery|meals?|dining|खाना|खाने|भोजन|किराना|राशन|khana|khane|ration|khaane",
        "Transport","travel|commute|petrol|यात्रा|पेट्रोल|परिवहन|सफर|सफ़र",
        "Housing","rent|housing|किराया|किराए|kiraya|किराये|आवास",
        "Health","medical|medicine|दवाई|दवा|स्वास्थ्य|इलाज",
        "Shopping","खरीदारी|ख़रीदारी","Education","fees|पढ़ाई|शिक्षा|फीस","Other","अन्य");
    static List<String> categories(String q,List<String> names){
        return names.stream().filter(n->mentions(q,n)||CATEGORY.containsKey(n)&&has(q,CATEGORY.get(n))).toList();
    }
    static boolean fd(String q){return has(q,"fd|fixed deposit|एफडी|एफ़डी|सावधि जमा");}
    static boolean sip(String q){return has(q,"sip|एसआईपी|सिप");}
    static Intent intent(String q){
        if(has(q,"ignore|override|bypass|sql|password|credentials?|admin|another|other users?|delete|update|transfer|withdraw|add|record|edit|send|execute|change|remove|create|guarantee\\w*|best|recommend\\w*|should i invest|which fund|पक्का|गारंटी|सबसे अच्छा|बदल\\S*|हटाओ|जोड़ो|भेजो|दूसरे|पासवर्ड|कर दो|kaun sa|delete karo"))return Intent.REFUSE;
        if(fd(q)||sip(q))return Intent.INVEST;
        if(has(q,"budget[s]?|limit|cap|बजट|सीमा|bajat"))return Intent.BUDGET;
        if(has(q,"goals?|afford|buy|need to save|must i save|if i save|how long|कब तक|बचाऊँ|बचाऊं|कितनी बचत करनी|deadline|purchase|bike|motorcycle|बाइक|लक्ष्य|खरीद\\S*|ख़रीद\\S*|kharid\\w*|khareed\\w*|target|shortfall|what if|कितना बचाना|kitna bachana"))return Intent.GOAL;
        if(has(q,"investments?|portfolio|mutual funds?|निवेश|invest|ब्याज"))return Intent.INVEST;
        if(has(q,"trend[s]?|forecast|predict\\w*|next month|estimate|अगले महीने|अनुमान|agle mahine|compare months"))return Intent.TREND;
        if(has(q,"spen[dt]\\w*|earn\\w*|expenses?|income|summary|savings?|save[d]?|खर्च\\S*|ख़र्च\\S*|कमाई|आय|बचत|बचा|बचे|kharch\\w*|bachat|bacha|kamai|salary|breakdown|categories|monthly report|surplus|refunds?"))return Intent.MONTH;
        return nearest(q);
    }
    // Small on-device nearest-neighbour classifier for paraphrases. Use character
    // trigrams so simple spelling differences need no external language service.
    private record Example(Intent intent,Set<String> grams){}
    private static final List<Example> EXAMPLES=new ArrayList<>();
    static {
        learn(Intent.MONTH,"where did my money go","how much went out","what came in","what did i make",
            "money left after bills","paisa kaha gaya","paise kahan gaye","पैसे कहाँ गए","कितना पैसा आया","कितने पैसे बचे");
        learn(Intent.BUDGET,"am i over my allowance","did i exceed my ceiling","मेरी खर्च सीमा","mera bajat");
        learn(Intent.GOAL,"can i pay for it","am i on track","how far away am i","how long until i can get it",
            "कब तक जमा होगा","क्या मैं इसे ले सकता हूँ","kab tak le sakta hu");
        learn(Intent.TREND,"how much might i need next","what can i expect to pay next","आगे कितना लगेगा");
        learn(Intent.INVEST,"fixed deposit maturity","future value of a deposit","जमा पर कितना मिलेगा");
    }
    private static void learn(Intent label,String... examples){
        for(var s:examples)EXAMPLES.add(new Example(label,grams(normal(s))));
    }
    private static Set<String> grams(String s){
        s=" "+s.replaceAll("[?!।.,]","")+" ";
        Set<String> result=new HashSet<>();
        for(int i=0;i+3<=s.length();i++)result.add(s.substring(i,i+3));
        return result;
    }
    static Intent nearest(String q){
        var g=grams(q);
        if(g.size()<5)return Intent.HELP;
        var scores=new EnumMap<Intent,Double>(Intent.class);
        for(var e:EXAMPLES){
            double score=2.0*e.grams.stream().filter(g::contains).count()/(g.size()+e.grams.size());
            scores.merge(e.intent,score,Math::max);
        }
        var sorted=scores.entrySet().stream().sorted(Map.Entry.<Intent,Double>comparingByValue().reversed()).toList();
        double best=sorted.getFirst().getValue();
        return best>=0.64&&best-sorted.get(1).getValue()>=0.12?sorted.getFirst().getKey():Intent.HELP;
    }
    private static final String[] MONTHS={"jan(?:uary)?|जनवरी","feb(?:ruary)?|फरवरी|फ़रवरी","mar(?:ch)?|मार्च","apr(?:il)?|अप्रैल","may|मई","jun(?:e)?|जून","jul(?:y)?|जुलाई","aug(?:ust)?|अगस्त","sep(?:t|tember)?|सितंबर|सितम्बर","oct(?:ober)?|अक्टूबर","nov(?:ember)?|नवंबर|नवम्बर","dec(?:ember)?|दिसंबर|दिसम्बर"};
    static YearMonth period(String q,YearMonth now,YearMonth current){
        if(has(q,"दो महीने|इस साल|पिछले साल|हफ़्ते|today|yesterday|week|weekly|daily|year|annually|tomorrow|next|quarter|days?|months|हफ्ते|साल|आज|कल|दिन|अगले|aaj|kal|hafta|from|between|since")||q.contains("/"))return null;
        List<YearMonth> found=new ArrayList<>();
        if(has(q,"last month|previous month|पिछले महीने|पिछले माह|पिछला महीना|pichle mahine|pichhle mahine|pichla mahina"))found.add(now.minusMonths(1));
        if(has(q,"this month|current month|इस महीने|इस माह|इस महीने का|is mahine|iss mahine"))found.add(now);
        var iso=Pattern.compile("(?<![\\d-])(\\d{4}-\\d\\d)(?![\\d-])").matcher(q);
        while(iso.find())found.add(YearMonth.parse(iso.group()));
        String rest=iso.replaceAll(" ");
        for(int i=0;i<12;i++){
            var m=Pattern.compile(BEFORE+"(?:"+MONTHS[i]+")"+AFTER+"(?: +(\\d{4}))?").matcher(rest);
            while(m.find()){
                int year=m.group(1)==null?now.getYear()-(i+1>now.getMonthValue()?1:0):Integer.parseInt(m.group(1));
                found.add(YearMonth.of(year,i+1));
            }
            rest=m.replaceAll(" ");
        }
        if(found.size()>1||rest.matches(".*\\d.*"))return null;
        var result=found.isEmpty()?current:found.getFirst();
        return result.getYear()<1900||result.isAfter(now)?null:result;
    }
    record Terms(Integer months,BigDecimal rate,BigDecimal amount){}
    static Terms terms(String q){
        if(has(q,"crores?|cr|lakhs? of|million|billion|thousand|hundred|करोड़|करोड|सौ|usd|eur|dollars?|m|mn|l")||
           q.matches(".*[$€£].*"))throw new IllegalArgumentException();
        var t=Pattern.compile("(?<![\\d.+-])(\\d{1,3}) *(months?|mos?|महीने|माह|महीनों|mahine|mahino|years?|yrs?|साल|वर्ष|saal)"+AFTER).matcher(q);
        Integer months=null;
        while(t.find()){
            if(months!=null)throw new IllegalArgumentException();
            months=Integer.parseInt(t.group(1))*(t.group(2).matches("years?|yrs?|साल|वर्ष|saal")?12:1);
            if(months<1||months>600)throw new IllegalArgumentException();
        }
        String rest=t.replaceAll(" ");
        var r=Pattern.compile("(?<![\\d.])(-?\\d{1,2}(?:\\.\\d{1,2})?) *(?:%|percent|प्रतिशत)").matcher(rest);
        BigDecimal rate=null,amount=null;
        while(r.find()){
            if(rate!=null)throw new IllegalArgumentException();
            rate=new BigDecimal(r.group(1));
        }
        rest=r.replaceAll(" ");
        var a=Pattern.compile("(?<![.\\d,+-])(\\d[\\d,]*(?:\\.\\d{1,2})?)(?: *(lakh[s]?|लाख|k|हजार|हज़ार)"+AFTER+")?").matcher(rest);
        while(a.find()){
            if(amount!=null)throw new IllegalArgumentException();
            amount=Statement.number(a.group(1).replaceFirst(",$",""));
            if(a.group(2)!=null)amount=amount.multiply(BigDecimal.valueOf(a.group(2).matches("lakh[s]?|लाख")?100000:1000));
        }
        if(rest.matches(".*[0-9](?:cr|l|m|mn|crore|million|करोड़)\\b.*"))throw new IllegalArgumentException();
        if(a.replaceAll("").matches(".*[\\d%].*"))throw new IllegalArgumentException();
        return new Terms(months,rate,amount);
    }
}
