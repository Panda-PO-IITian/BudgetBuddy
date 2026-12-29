package in.budgetbuddy;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.*;
import org.junit.jupiter.api.Test;
import static in.budgetbuddy.GoalMath.*;
import static org.junit.jupiter.api.Assertions.*;

class GoalMathTest {
    private BigDecimal n(long value){ return BigDecimal.valueOf(value); }
    private Forecast bike(int rate,int months,int monthly){
        return project(n(200000),n(100000),0,n(rate),months,n(monthly),NORMAL);
    }
    @Test void facultyExampleAndMinimums(){
        var plain=bike(0,12,7500);
        var growth=bike(7,12,7500);
        assertEquals(n(8334),plain.needed());
        assertEquals(n(7750),growth.needed());
        assertEquals(n(584),plain.needed().subtract(growth.needed()));
        assertEquals(14,plain.months());
        assertEquals(13,growth.months());
        assertEquals(n(7693),bike(0,13,7500).needed());
        assertEquals(107000,growth.openingValue().intValueExact());
        for(int r:new int[]{-7,0,7,12}) for(int h:new int[]{1,3,11,12,13,60}) {
            int min=bike(r,h,0).needed().intValueExact();
            assertTrue(bike(r,h,min).byDeadline().intValue()>=200000);
            if(min>0) assertTrue(bike(r,h,min-1).byDeadline().intValue()<200000);
            var eta=bike(r,h,7500).months();
            assertTrue(bike(r,eta-1,7500).byDeadline().intValue()<200000);
            assertTrue(bike(r,eta,7500).byDeadline().intValue()>=200000);
        }
    }
    @Test void lockedFundsAndBoundaries(){
        assertEquals("STALLED",bike(0,12,0).status());
        assertEquals("LIMIT",bike(0,12,1).status());
        assertEquals(600,project(n(600),n(0),0,n(0),600,n(1),NORMAL).months());
        assertEquals(0,project(n(1),n(1),0,n(0),6,n(0),NORMAL).months());
        var locked=project(n(100),n(100),13,n(0),12,n(0),NORMAL);
        assertEquals(13,locked.months());
        assertEquals(n(9),locked.needed());
        assertEquals(0,locked.byDeadline().signum());
        assertThrows(Errors.Problem.class,()->months(YearMonth.of(2026,12),"2027-13"));
        assertThrows(Errors.Problem.class,()->bike(7,601,0));
    }
    @Test void missedMonthBillAndIncomeDrop(){
        var result=project(n(12000),n(0),0,n(0),12,n(1100),new Shock(2,n(100),n(500),n(0)));
        assertEquals(10500,result.byDeadline().intValueExact());
        assertEquals(14,result.months());
        assertEquals(n(1237),result.needed());
        assertEquals(13200,project(n(12000),n(0),0,n(0),12,n(1100),
            new Shock(0,n(0),n(0),n(10))).price().intValueExact());
        assertNull(project(n(10),n(0),0,n(0),1,n(10),new Shock(1,n(0),n(0),n(0))).needed());
    }
    @Test void deficitsMissingMonthsAndOneOff(){
        var now=YearMonth.of(2027,1);
        var events=new ArrayList<Planner.Event>();
        for(int value:new int[]{-5000,5000,10000,11500,18000,25000})
            events.add(new Planner.Event(UUID.randomUUID(),now.minusMonths(events.size()+1).atDay(1).toString(),"",n(value)));
        assertNull(Planner.history(now,events.subList(0,2),Set.of(),n(0)).capacity());
        var full=Planner.history(now,events,Set.of(),n(3000));
        assertEquals(n(7750),full.capacity());
        assertEquals(n(-5000),full.lowest());
        assertEquals(10750,full.median().intValueExact());
        var adjusted=Planner.history(now,events,Set.of(events.get(0).id()),n(3000));
        assertEquals(n(8583),adjusted.capacity());
        assertEquals(n(-5000),adjusted.months().get(5).actual());
        assertEquals(n(0),Planner.history(now,events,Set.of(),n(15000)).capacity());
    }
}
