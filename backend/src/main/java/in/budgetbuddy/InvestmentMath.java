package in.budgetbuddy;

import java.math.*;
import java.util.*;
import jakarta.validation.constraints.*;
import static java.math.BigDecimal.*;
import static java.math.RoundingMode.HALF_UP;
import static in.budgetbuddy.Errors.Problem;

/** Pure educational scenarios. Neither the ledger nor goal allocations are mutated. */
final class InvestmentMath {
    static final String VERSION="investment-v1";
    private static final MathContext MC=MathContext.DECIMAL128;
    enum Mode { FD, RD, LUMP, SIP, STEP, MIX, PORTFOLIO, EMI }
    record Inputs(@NotNull Mode mode, @NotNull @Min(1) @Max(300) Integer term,
                  @NotNull @Min(1) @Max(300) Integer access,
                  BigDecimal amount, BigDecimal monthly, BigDecimal rate, BigDecimal stress,
                  BigDecimal step, BigDecimal bankRate, Integer frequency, Boolean payout,
                  Boolean early, BigDecimal exitRate, Integer lockMonths, BigDecimal tax,
                  BigDecimal cash, BigDecimal bank, BigDecimal fund,
                  BigDecimal down, BigDecimal fees, BigDecimal room, BigDecimal savings) {}
    record Split(String name, BigDecimal cash, BigDecimal bank, BigDecimal fund) {}
    static final List<Split> MIXES=List.of(split("Preservation",50,50,0),split("Conservative",25,60,15),
        split("Balanced",15,45,40),split("Growth",10,20,70));
    private static Split split(String name,int cash,int bank,int fund) {
        return new Split(name,valueOf(cash),valueOf(bank),valueOf(fund));
    }
    record Point(int month,BigDecimal paid,BigDecimal gain,BigDecimal tax,BigDecimal value,
                 BigDecimal available,BigDecimal downside,BigDecimal distributed) {}
    record Comparison(Split mix,Point result) {}
    record Payment(int month,BigDecimal payment,BigDecimal principal,BigDecimal interest,BigDecimal balance) {}
    record Loan(BigDecimal borrowed,BigDecimal emi,BigDecimal interest,BigDecimal total,
                BigDecimal roomAfter,BigDecimal cashLeft,BigDecimal upfrontLeft,List<Payment> schedule) {}
    record Outcome(Point end,Point access,List<Point> years,List<Comparison> alternatives,Loan loan) {}

    private static void require(boolean ok,String message){if(!ok) throw new Problem(400,message);}
    private static void range(BigDecimal n,int min,long max,String label) {
        require(n!=null && n.scale()<=2 && n.scale()>=-10 && n.compareTo(valueOf(min))>=0 &&
            n.compareTo(valueOf(max))<=0,"Enter "+label+" between "+min+" and "+max+" with up to two decimals.");
    }
    private static void amount(BigDecimal n,String label){range(n,0,9999999999L,label);}
    private static BigDecimal round(BigDecimal n){return n.setScale(2,HALF_UP);}
    private static BigDecimal pct(BigDecimal n){return n.movePointLeft(2);}
    private static boolean deposit(Mode m){return m==Mode.FD||m==Mode.RD||m==Mode.PORTFOLIO;}
    private static boolean market(Mode m){return m!=Mode.FD&&m!=Mode.RD&&m!=Mode.EMI;}

    static Outcome simulate(Inputs i) {
        Mode m=i.mode;
        require(m!=null && i.term!=null && i.term>=1 && i.term<=300,"Choose a term of 1 to 300 months.");
        if(m!=Mode.RD && m!=Mode.SIP && m!=Mode.STEP) amount(i.amount,"an opening amount");
        if(m==Mode.EMI) return new Outcome(null,null,List.of(),List.of(),loan(i));
        require(i.access!=null&&i.access>=1&&i.access<=i.term,"Choose a purchase month within the term.");
        range(i.tax,0,100,"a tax assumption");
        if(m==Mode.RD||m==Mode.MIX||m==Mode.SIP||m==Mode.STEP) amount(i.monthly,"a monthly amount");
        boolean hasPrincipal=switch(m){
            case RD,SIP,STEP -> i.monthly.signum()>0;
            case MIX -> i.amount.signum()>0||i.monthly.signum()>0;
            default -> i.amount.signum()>0;
        };
        require(hasPrincipal,"Choose a positive contribution.");
        if(m==Mode.STEP)range(i.step,0,30,"an annual increase");
        if(deposit(m)){
            range(i.bankRate,0,30,"a deposit rate");
            require(i.frequency!=null&&Set.of(1,2,4,12).contains(i.frequency),"Choose a compounding frequency.");
            if(Boolean.TRUE.equals(i.early)) {
                range(i.exitRate,0,30,"an early closure rate");
                require(i.exitRate.compareTo(i.bankRate)<=0,"The exit rate cannot exceed the quoted rate.");
            }
        }
        if(market(m)){
            range(i.rate,-90,30,"an assumed return");
            range(i.stress,-100,30,"a downside return");
            require(i.stress.compareTo(i.rate)<=0,"Downside return cannot exceed the base case.");
            require(i.lockMonths!=null&&i.lockMonths>=0&&i.lockMonths<=600,"Enter a lock of 0 to 600 months.");
        }
        if(m==Mode.PORTFOLIO){
            range(i.cash,0,100,"cash weight");range(i.bank,0,100,"deposit weight");range(i.fund,0,100,"fund weight");
            require(i.cash.add(i.bank).add(i.fund).compareTo(valueOf(100))==0,"Portfolio weights must total 100%.");
        }
        Split mix=m==Mode.PORTFOLIO?new Split("Custom",i.cash,i.bank,i.fund):null;
        var years=new ArrayList<Point>();
        var alternatives=new ArrayList<Comparison>();
        for(int year=1;year<=5;year++) years.add(point(i,mix,year*12,year*12));
        if(mix!=null) for(Split other:MIXES) alternatives.add(new Comparison(other,point(i,other,i.term,i.term)));
        return new Outcome(point(i,mix,i.term,i.term),point(i,mix,i.access,i.term),years,alternatives,null);
    }

    // Monthly equivalent of a nominal rate with the specified number of credits per year.
    private static BigDecimal factor(BigDecimal rate,int frequency) {
        BigDecimal per=ONE.add(pct(rate).divide(valueOf(frequency),MC));
        return valueOf(StrictMath.pow(per.doubleValue(),frequency/12.0));
    }
    private record Deposit(BigDecimal total, BigDecimal distributed){}
    private static Deposit bank(Inputs i,BigDecimal opening,BigDecimal instalment,BigDecimal rate,int n) {
        int interval=12/i.frequency;
        BigDecimal f=factor(rate,i.frequency),pot=opening,paid=ZERO,principal=opening;
        for(int month=1;month<=n;month++){
            // RD instalments arrive at the start of each month.
            principal=principal.add(instalment);
            pot=pot.add(instalment).multiply(f,MC);
            if(Boolean.TRUE.equals(i.payout) && i.mode!=Mode.PORTFOLIO && (month%interval==0||month==n)){
                paid=paid.add(pot.subtract(principal));
                pot=principal;
            }
        }
        return new Deposit(pot.add(paid),paid);
    }
    private static BigDecimal levy(BigDecimal gain,BigDecimal tax){return gain.max(ZERO).multiply(pct(tax));}
    private static Point point(Inputs i,Split mix,int n,int maturity) {
        Mode m=i.mode;
        BigDecimal cash=ZERO,fd=ZERO,rd=ZERO,opening=ZERO,monthly=ZERO;
        switch(m) {
            case FD -> fd=i.amount;
            case RD -> rd=i.monthly;
            case LUMP -> opening=i.amount;
            case SIP,STEP -> monthly=i.monthly;
            case MIX -> { opening=i.amount; monthly=i.monthly; }
            case PORTFOLIO -> {
                cash=i.amount.multiply(pct(mix.cash));
                fd=i.amount.multiply(pct(mix.bank));
                opening=i.amount.subtract(cash).subtract(fd);
            }
            default -> throw new IllegalStateException();
        }
        BigDecimal invested=opening,funds=opening,down=opening,liquid=ZERO;
        if(market(m)){
            var growth=factor(i.rate,1);var shocked=factor(i.stress,1);
            if(n>=i.lockMonths)liquid=opening;
            for(int month=1;month<=n;month++) {
                if(m==Mode.STEP && month>1 && month%12==1)
                    monthly=round(monthly.multiply(ONE.add(pct(i.step))));
                invested=invested.add(monthly);
                funds=funds.multiply(growth,MC).add(monthly);
                down=down.multiply(shocked,MC).add(monthly);
                // Each contribution has its own release month.
                liquid=liquid.multiply(growth,MC);
                if(n-month>=i.lockMonths)liquid=liquid.add(monthly);
            }
        }
        var pot=deposit(m)?bank(i,fd,rd,i.bankRate,n):new Deposit(ZERO,ZERO);
        BigDecimal paid=cash.add(fd).add(rd.multiply(valueOf(n))).add(invested);
        BigDecimal gross=cash.add(pot.total).add(funds),lossCase=cash.add(pot.total).add(down);
        BigDecimal gain=round(gross).subtract(round(paid)),tax=round(levy(gain,i.tax));
        BigDecimal exit=pot.total;
        if(n<maturity && deposit(m)) {
            if(Boolean.TRUE.equals(i.early))exit=bank(i,fd,rd,i.exitRate,n).total;
            else {
                int last=n-n%(12/i.frequency);
                exit=Boolean.TRUE.equals(i.payout)&&m!=Mode.PORTFOLIO?bank(i,fd,rd,i.bankRate,last).distributed:ZERO;
            }
        }
        return new Point(n,round(paid),gain,tax,round(gross).subtract(tax),
            round(cash.add(exit).add(liquid)),round(lossCase.subtract(levy(lossCase.subtract(paid),i.tax))),
            round(pot.distributed));
    }

    private static Loan loan(Inputs i){
        amount(i.down,"a down payment");amount(i.fees,"fees");amount(i.room,"monthly room");amount(i.savings,"available savings");
        require(i.amount.compareTo(i.down)>0,"Down payment must be lower than the price.");
        range(i.rate,0,60,"a loan rate");
        BigDecimal balance=i.amount.subtract(i.down),principal=balance;
        var rate=pct(i.rate).divide(valueOf(12),MC);
        var power=ONE.add(rate).pow(i.term,MC);
        BigDecimal emi=round(rate.signum()==0?principal.divide(valueOf(i.term),MC):
            principal.multiply(rate).multiply(power).divide(power.subtract(ONE),MC));
        require(emi.signum()>0,"The payment rounds to zero. Shorten the loan.");
        List<Payment> schedule=new ArrayList<>();
        BigDecimal sum=ZERO,peak=ZERO;
        for(int month=1;month<=i.term&&balance.signum()>0;month++){
            BigDecimal interest=round(balance.multiply(rate));
            BigDecimal paid=month==i.term?balance:emi.subtract(interest).min(balance);
            require(paid.signum()>0,"Choose a shorter term or larger loan.");
            balance=balance.subtract(paid);
            sum=sum.add(interest);
            peak=peak.max(paid.add(interest));
            schedule.add(new Payment(month,paid.add(interest),paid,interest,balance));
        }
        return new Loan(principal,emi,sum,i.amount.add(i.fees).add(sum),i.room.subtract(peak),
                i.savings.subtract(i.amount),i.savings.subtract(i.down).subtract(i.fees),schedule);
    }
}
