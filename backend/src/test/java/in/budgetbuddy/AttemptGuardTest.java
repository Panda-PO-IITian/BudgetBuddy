package in.budgetbuddy;

import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.Test;
import java.time.*;

class AttemptGuardTest {
    @Test void guardLimitsEachBucketSeparately() {
        var guard = new AttemptGuard(Clock.systemUTC());
        for (int i=0;i<5;i++) assertTrue(guard.take("member",5));
        assertFalse(guard.take("member",5));
        assertTrue(guard.take("other",5));
    }

    @Test void handlesMultibytePasswordsAndEmailCase() {
        assertFalse(Identity.tooLong("₹".repeat(24)));
        assertTrue(Identity.tooLong("₹".repeat(25)));
        assertEquals("a@example.org",Identity.canonical(" A@EXAMPLE.org "));
    }
}
