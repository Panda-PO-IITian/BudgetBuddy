package in.budgetbuddy;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.YearMonth;
import static java.math.BigDecimal.ZERO;
import static java.time.temporal.ChronoUnit.MONTHS;
import static in.budgetbuddy.Errors.Problem;

/** Deposits arrive at month end and earn nothing. Only the earmarked pot grows. */
final class GoalMath {
    static final int LIMIT = 600;
    record Shock(int skip, BigDecimal loss, BigDecimal bill, BigDecimal inflation) {}
    static final Shock NORMAL = new Shock(0,ZERO,ZERO,ZERO);
    record Forecast(BigDecimal needed, BigDecimal byDeadline, BigDecimal price,
                    BigDecimal openingValue, Integer months, String status) {}

    private static BigDecimal grow(BigDecimal principal, BigDecimal percent, int month) {
        if (month==0 || principal.signum()==0 || percent.signum()==0) return principal;
        BigDecimal factor=BigDecimal.ONE.add(percent.movePointLeft(2));
        // Whole years are exact. Use a fractional power only for the remaining months.
        BigDecimal full=principal.multiply(factor.pow(month/12));
        if (month%12!=0)
            full=full.multiply(BigDecimal.valueOf(StrictMath.pow(factor.doubleValue(),(month%12)/12.0)));
        return full.setScale(2,RoundingMode.HALF_UP);
    }

    static Forecast project(BigDecimal target, BigDecimal opening, int lock, BigDecimal rate,
                            int horizon, BigDecimal deposit, Shock shock) {
        if(horizon<0 || horizon>LIMIT || lock<0 || target.signum()<=0 || opening.signum()<0 ||
           deposit.signum()<0 || rate.compareTo(BigDecimal.valueOf(-100))<=0)
            throw new Problem(400,"Check the target, dates and amounts.");
        BigDecimal regular=deposit.subtract(shock.loss).max(ZERO);
        BigDecimal price=grow(target,shock.inflation,horizon);
        BigDecimal accessible=horizon<lock?ZERO:grow(opening,rate,horizon);
        BigDecimal gap=price.subtract(accessible);
        int count=payments(horizon,shock.skip);
        BigDecimal required=gap.signum()<=0?ZERO:count==0?null:
            gap.add(shock.bill).divide(BigDecimal.valueOf(count),0,RoundingMode.CEILING)
                .add(shock.loss).setScale(0,RoundingMode.CEILING);
        BigDecimal end=accessible.add(netDeposits(regular,count,shock.bill));
        Integer when=null;
        for(int m=0;m<=LIMIT;m++) {
            BigDecimal pot=m<lock?ZERO:grow(opening,rate,m);
            BigDecimal funds=pot.add(netDeposits(regular,payments(m,shock.skip),shock.bill));
            if(funds.compareTo(grow(target,shock.inflation,m))>=0) {
                when=m;
                break;
            }
        }
        boolean stalled=regular.signum()==0 && (opening.signum()==0 || rate.compareTo(shock.inflation)<=0)
                && opening.compareTo(target)<0;
        String status=when==null?(stalled?"STALLED":"LIMIT"):when==0?"REACHED":"PROJECTED";
        if("REACHED".equals(status)) required=ZERO;
        return new Forecast(required,end,price,accessible,when,status);
    }
    private static int payments(int m,int skip) { return m-(skip>0 && skip<=m?1:0); }
    private static BigDecimal netDeposits(BigDecimal regular,int count,BigDecimal bill) {
        return regular.multiply(BigDecimal.valueOf(count)).subtract(bill).max(ZERO);
    }

    static int months(YearMonth now,String date) {
        try {
            if(date==null || !date.matches("[0-9]{4}-[0-9]{2}")) throw new java.time.DateTimeException("date");
            int n=(int)MONTHS.between(now,YearMonth.parse(date));
            if(n>LIMIT) throw new Problem(400,"Choose a date within the next 600 months.");
            return Math.max(n,0);
        } catch(java.time.DateTimeException e){ throw new Problem(400,"Choose a valid month."); }
    }
}
