package com.moneymatters.portfolio.dto;

import com.moneymatters.portfolio.entity.Holding;
import com.moneymatters.portfolio.entity.Transaction;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class TransactionRequest {

    @NotNull(message = "Transaction type required")
    private Transaction.TransactionType transactionType;

    @NotNull(message = "Asset type required")
    private Holding.AssetType assetType;

    @NotBlank(message = "Asset name required")
    private String assetName;

    @NotBlank(message = "Asset symbol required")
    private String assetSymbol;

    @NotBlank(message = "Exchange required")
    private String exchange;

    @NotNull(message = "Quantity required")
    @Positive(message = "Quantity must be positive")
    private BigDecimal quantity;

    @NotNull(message = "Price per unit required")
    @PositiveOrZero(message = "Price per unit cannot be negative")
    private BigDecimal pricePerUnit;

    @PositiveOrZero(message = "Charges cannot be negative")
    private BigDecimal charges;

    @NotNull(message = "Transaction date required")
    @PastOrPresent(message = "Transaction date cannot be in the future")
    private LocalDate transactionDate;

    @Size(max = 500, message = "Notes cannot exceed 500 characters")
    private String notes;

    /** Bonus and split units are received free, so only they may have a zero price. */
    @JsonIgnore
    @AssertTrue(message = "Price per unit must be positive")
    public boolean isPriceValidForType() {
        return pricePerUnit == null || transactionType == null || pricePerUnit.signum() > 0
            || transactionType == Transaction.TransactionType.BONUS
            || transactionType == Transaction.TransactionType.SPLIT;
    }
}
