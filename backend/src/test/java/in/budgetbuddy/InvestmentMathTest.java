package in.budgetbuddy;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import static in.budgetbuddy.InvestmentMath.*;
import static in.budgetbuddy.InvestmentMath.Mode.*;
import static org.junit.jupiter.api.Assertions.*;

class InvestmentMathTest {
    private BigDecimal n(long v){return BigDecimal.valueOf(v);}
    private int months=12, access=6, lock=0, weight=40;
    private BigDecimal rate=n(7),bank=n(6),tax=n(0);
    private boolean payout=false,early=false;
    private Outcome run(Mode mode){
        return simulate(new Inputs(mode,months,access,n(100000),n(3000),rate,n(-20),n(10),bank,
            4,payout,early,n(4),lock,tax,n(15),n(45),n(weight),n(0),n(1000),n(9000),n(20000)));
    }
    private void money(String expected,BigDecimal actual){
        assertEquals(0,new BigDecimal(expected).compareTo(actual),()->"Expected "+expected+", got "+actual);
    }
    @Test void facultyExample(){
        months=36;var a=run(MIX);
        money("208000",a.end().paid());money("241908.55",a.end().value());
        assertEquals(5,a.years().size());
        assertEquals(a.end(),a.years().get(2));
        money("107000",run(LUMP).years().get(0).value());
    }
    @Test void depositMaturityAndEarlyClosure(){
        var a=run(FD);
        money("106136.36",a.end().value());money("0",a.access().available());
        early=true;
        money("102010",run(FD).access().available());
        early=false;payout=true;access=5;
        money("1500",run(FD).access().available());money("6000",run(FD).end().distributed());
        money("106000",run(FD).end().value());
    }
    @Test void monthlyTimingAndLock(){
        months=1;access=1;lock=1;
        money("3000",run(SIP).end().value());
        money("0",run(SIP).end().available());
        assertTrue(run(RD).end().value().compareTo(n(3000))>0);
        months=2;rate=n(0);
        money("3000",run(SIP).end().available());
    }
    @Test void annualStepIsAfterTwelveDeposits(){
        rate=n(0);months=13;
        money("39300",run(STEP).end().value());
        money("36000",run(STEP).years().getFirst().value());
        money("39000",run(SIP).end().paid());
        bank=n(0);money("39000",run(RD).end().value());
    }
    @Test void negativeAndMissingRates(){
        rate=n(-10);tax=n(20);
        money("90000",run(LUMP).end().value());money("0",run(LUMP).end().tax());
        money("80000",run(LUMP).end().downside());
        rate=n(10);money("108000",run(LUMP).end().value());
        rate=null;assertThrows(Errors.Problem.class,()->run(SIP));
        bank=null;assertThrows(Errors.Problem.class,()->run(FD));
    }
    @Test void allocationAndLiquidity(){
        lock=7;var a=run(PORTFOLIO);
        money("15000",a.access().available());money("100000",a.end().paid());
        assertEquals(4,a.alternatives().size());
        weight=39;assertThrows(Errors.Problem.class,()->run(PORTFOLIO));
    }
    @Test void loanScheduleReconciles(){
        rate=n(12);var loan=run(EMI).loan();
        money("8884.88",loan.emi());money("1000",loan.schedule().getFirst().interest());
        money("0",loan.schedule().getLast().balance());
        money("100000",loan.schedule().stream().map(Payment::principal).reduce(n(0),BigDecimal::add));
        money("101000",loan.total().subtract(loan.interest()));
        rate=n(0);var free=run(EMI).loan();
        money("0",free.interest());money("8333.37",free.schedule().getLast().payment());
        money("666.63",free.roomAfter());
    }
}
