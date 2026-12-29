package in.budgetbuddy;

import java.net.*;
import java.net.http.*;
import java.time.Duration;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;
import static in.budgetbuddy.Buddy.*;
import static in.budgetbuddy.BuddyApi.Reply;

/** Optional local model selects a reviewed follow-up. Its text is never displayed. */
@Component
class BuddyGuide {
    interface Model { String select(String prompt) throws Exception; }
    private final Model model;
    @Autowired BuddyGuide(@Value("${budgetbuddy.local-model:}") String name){
        model=name.matches("[a-zA-Z0-9_.:-]{1,80}")?new Loopback(name):null;
    }
    BuddyGuide(Model model){this.model=model;}
    boolean enabled(){return model!=null;}

    private enum Hint {
        HISTORY("Check that all cash expenses are included before comparing months.","तुलना से पहले नकद खर्च भी जाँचें।"),
        REFUND("A refund reduces spending in the month it was posted.","रिफंड मिलने वाले महीने का खर्च कम होता है।"),
        LIMIT("Overall and category limits overlap. Avoid adding them together.","कुल और श्रेणी की सीमाएँ एक ही खर्च पर लागू हो सकती हैं। इन्हें जोड़ें नहीं।"),
        TIME("Try a longer deadline to see how the monthly requirement changes.","अवधि बढ़ाकर मासिक बचत में अंतर देखें।"),
        BACKING("Compare the assigned amount with the funds still available after reserves.","रिज़र्व के बाद उपलब्ध राशि और लक्ष्य की तय राशि की तुलना करें।"),
        RATE("Test a lower annual rate to see how much the result depends on growth.","कम वार्षिक दर लगाकर देखें कि वृद्धि से कितना अंतर पड़ता है।"),
        ACCESS("Check when the money becomes available before using it for a purchase.","खरीद से पहले जाँचें कि राशि कब उपलब्ध होगी।"),
        MEDIAN("The median is less affected by a single unusually expensive month.","एक बहुत महँगे महीने का असर मध्यिका पर कम होता है।");
        final Text text;
        Hint(String en,String hi){text=new Text(en,hi);}
    }
    Reply explain(Answer a,boolean consent){
        List<Hint> options=switch(a.topic){
            case "MONTH","CATEGORY" -> List.of(Hint.HISTORY,Hint.REFUND);
            case "BUDGET" -> List.of(Hint.LIMIT,Hint.REFUND);
            case "TREND" -> List.of(Hint.MEDIAN,Hint.HISTORY);
            case "GOAL" -> List.of(Hint.TIME,Hint.BACKING,Hint.RATE);
            case "INVEST" -> List.of(Hint.RATE,Hint.ACCESS);
            default -> List.of();
        };
        if(options.isEmpty())return new Reply(a,"LOCAL",null);
        if(consent&&enabled()){
            String prompt="Select one useful teaching tip for a personal finance lesson on "+a.topic+
                ". Reply with one exact identifier only. Choices: "+
                options.stream().map(h->h.name()+" = "+h.text.en()).toList();
            try{
                var choice=model.select(prompt).strip();
                for(var hint:options)if(hint.name().equals(choice))return new Reply(a,"GUIDED",hint.text);
            }catch(InterruptedException e){Thread.currentThread().interrupt();}
            catch(Exception ignored){ /* The verified calculation remains available. */ }
        }
        return new Reply(a,consent?"FALLBACK":"LOCAL",options.getFirst().text);
    }

    static final class Loopback implements Model {
        private final JsonMapper json=JsonMapper.builder().build();
        private final HttpClient http=HttpClient.newBuilder().proxy(HttpClient.Builder.NO_PROXY)
            .connectTimeout(Duration.ofSeconds(1)).followRedirects(HttpClient.Redirect.NEVER).build();
        private final String name;
        private final URI endpoint;
        Loopback(String name){this(name,11434);}
        Loopback(String name,int port){
            this.name=name;
            endpoint=URI.create("http://127.0.0.1:"+port+"/v1/chat/completions");
        }
        public String select(String prompt)throws Exception{
            String body=json.writeValueAsString(Map.of("model",name,"temperature",0,"max_tokens",12,
                "messages",List.of(Map.of("role","user","content",prompt))));
            var req=HttpRequest.newBuilder(endpoint)
                .timeout(Duration.ofSeconds(4)).header("Content-Type","application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body)).build();
            var res=http.send(req,HttpResponse.BodyHandlers.ofString());
            if(res.statusCode()!=200||res.body().length()>8192)return "";
            var node=json.readTree(res.body()).at("/choices/0/message/content");
            return node.isString()?node.asString():"";
        }
    }
}
