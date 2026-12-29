package in.budgetbuddy;

import java.math.BigDecimal;
import java.security.Principal;
import java.util.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/workspaces/{workspaceId}/planner")
class PlannerApi {
    record Goal(@NotBlank @Size(max=48) String name,
                @NotNull @Positive @Digits(integer=10,fraction=2) BigDecimal target,
                @NotNull @PositiveOrZero @Digits(integer=10,fraction=2) BigDecimal opening,
                @NotNull @PositiveOrZero @Digits(integer=10,fraction=0) BigDecimal deposit,
                @NotNull @DecimalMin("-50") @DecimalMax("30") @Digits(integer=2,fraction=2) BigDecimal rate,
                @NotBlank String deadline, String release) {}
    record ExceptionItem(@NotNull UUID id,@NotBlank @Size(max=120) String reason) {}
    record Plan(@NotNull @PositiveOrZero Long revision,
                @NotNull @PositiveOrZero @Digits(integer=10,fraction=2) BigDecimal reserve,
                @NotNull @PositiveOrZero @Digits(integer=10,fraction=2) BigDecimal buffer,
                @NotNull @PositiveOrZero @Digits(integer=10,fraction=2) BigDecimal principal,
                @NotNull @PositiveOrZero @Digits(integer=10,fraction=2) BigDecimal topup,
                @NotNull @Size(max=12) List<@NotNull @Valid Goal> goals,
                @NotNull @Size(max=24) List<@NotNull @Valid ExceptionItem> excluded) {}
    record Scenario(@NotNull @Min(0) @Max(11) Integer index,
                    @NotNull @Min(0) @Max(600) Integer skip,
                    @NotNull @PositiveOrZero @Digits(integer=10,fraction=0) BigDecimal loss,
                    @NotNull @PositiveOrZero @Digits(integer=10,fraction=2) BigDecimal bill,
                    @NotNull @DecimalMin("0") @DecimalMax("30") @Digits(integer=2,fraction=2) BigDecimal inflation) {}
    record Preview(@Valid @NotNull Plan plan,@Valid Scenario scenario) {}

    private final Identity identity;
    private final Planner service;
    PlannerApi(Identity identity, Planner service){ this.identity=identity; this.service=service; }

    @GetMapping
    Planner.Result get(Principal p,@PathVariable UUID workspaceId) {
        return service.read(identity.current(p).id(),workspaceId,null,null);
    }
    @PostMapping("/preview")
    Planner.Result preview(Principal p,@PathVariable UUID workspaceId,@Valid @RequestBody Preview request) {
        return service.read(identity.current(p).id(),workspaceId,request.plan(),request.scenario());
    }
    @PostMapping
    Planner.Result save(Principal p,@PathVariable UUID workspaceId,@Valid @RequestBody Plan plan) {
        return service.save(identity.current(p).id(),workspaceId,plan);
    }
}
