package in.budgetbuddy;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.security.Principal;
import java.util.UUID;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/workspaces/{workspaceId}")
class LedgerApi {
    record NewEntry(
        @NotNull UUID accountId, UUID destinationId, UUID refundOf, UUID replaces,
        @NotNull @Pattern(regexp="INCOME|EXPENSE|TRANSFER|REFUND|ADJUSTMENT") String kind,
        @Positive @Digits(integer=10, fraction=2) BigDecimal amount,
        @Size(max=40) @Pattern(regexp="^[^\\p{Cntrl}]+$") String category,
        @Size(max=120) @Pattern(regexp="^[^\\p{Cntrl}]*$") String note, LocalDate postedOn,
        @Digits(integer=17,fraction=2) BigDecimal expectedBalance,
        @Digits(integer=17,fraction=2) BigDecimal actualBalance) {}
    record Reversal(@NotBlank @Size(max=120) String reason) {}
    record Label(@NotNull @Pattern(regexp="INCOME|EXPENSE") String kind,
                 @NotBlank @Size(max=40) @Pattern(regexp="[^\\p{Cntrl}]+") String name) {}
    record Limit(@NotBlank String month,@NotNull @Size(max=40) String category,
                 @PositiveOrZero @Digits(integer=10,fraction=2) BigDecimal cap,
                 @Min(1) @Max(100) int warnAt, Boolean remove) {}

    private final Identity identity;
    private final Ledger ledger;

    LedgerApi(Identity identity, Ledger ledger) {
        this.identity = identity;
        this.ledger = ledger;
    }

    @GetMapping("/overview")
    Ledger.Overview overview(Principal principal, @PathVariable UUID workspaceId, @RequestParam(required=false) String month) {
        return ledger.overview(identity.current(principal).id(),workspaceId,month);
    }

    @PostMapping("/entries")
    ResponseEntity<Ledger.Receipt> add(Principal principal, @PathVariable UUID workspaceId,
            @RequestHeader("Idempotency-Key") UUID key, @Valid @RequestBody NewEntry request) {
        Ledger.Receipt result = ledger.add(identity.current(principal).id(),workspaceId,key,request);
        return ResponseEntity.status(result.replayed() ? 200 : 201).body(result);
    }
    @PostMapping("/entries/{entryId}/reversals")
    void reverse(Principal principal,@PathVariable UUID workspaceId,@PathVariable UUID entryId,
                 @Valid @RequestBody Reversal request) {
        ledger.reverse(identity.current(principal).id(),workspaceId,entryId,request.reason().strip());
    }
    @PostMapping("/labels")
    void label(Principal principal,@PathVariable UUID workspaceId,@Valid @RequestBody Label request) {
        ledger.label(identity.current(principal).id(),workspaceId,request);
    }
    @PostMapping("/labels/remove")
    void removeLabel(Principal principal,@PathVariable UUID workspaceId,@Valid @RequestBody Label request) {
        ledger.removeLabel(identity.current(principal).id(),workspaceId,request);
    }
    @PostMapping("/budgets")
    void budget(Principal principal,@PathVariable UUID workspaceId,@Valid @RequestBody Limit request) {
        ledger.budget(identity.current(principal).id(),workspaceId,request);
    }
}
