package com.moneymatters.calculators.dto;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.math.BigDecimal;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class AssetAllocationRequest {

    @NotEmpty(message = "At least one asset class required")
    @Valid
    private List<AssetClass> currentHoldings;

    @NotEmpty(message = "Target allocation required")
    @Valid
    private List<TargetAllocation> targetAllocations;

    @JsonIgnore
    @AssertTrue(message = "Target percentages must add up to 100")
    public boolean isTargetTotalValid() {
        if (targetAllocations == null) return true;
        BigDecimal total = targetAllocations.stream()
            .filter(t -> t != null && t.getTargetPercentage() != null)
            .map(TargetAllocation::getTargetPercentage)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        return total.subtract(new BigDecimal(100)).abs().compareTo(new BigDecimal("0.1")) <= 0; // 33.33 x 3 is fine
    }

    @PositiveOrZero(message = "Fresh investment cannot be negative")
    private BigDecimal freshInvestment;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AssetClass {
        
        @NotBlank(message = "Asset name required")
        private String assetName;  // "Equity", "Debt", "Gold", "Cash"
        
        @NotNull
        @PositiveOrZero(message = "Current value cannot be negative")
        private BigDecimal currentValue;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TargetAllocation {
        
        @NotBlank(message = "Asset name required")
        private String assetName;
        
        @NotNull
        @DecimalMin(value = "0.0", message = "Target % cannot be negative")
        @DecimalMax(value = "100.0", message = "Target % cannot exceed 100")
        private BigDecimal targetPercentage;
    }
}
