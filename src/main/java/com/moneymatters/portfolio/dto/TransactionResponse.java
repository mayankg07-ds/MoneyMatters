package com.moneymatters.portfolio.dto;

import com.moneymatters.portfolio.entity.Holding;
import com.moneymatters.portfolio.entity.Transaction;
import com.moneymatters.portfolio.util.LedgerCalculator.Disposal;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class TransactionResponse {

    private Long id;
    private String userId;
    private Long holdingId;
    private Transaction.TransactionType transactionType;
    private Holding.AssetType assetType;
    private String assetName;
    private String assetSymbol;
    private String exchange;
    private BigDecimal quantity;
    private BigDecimal pricePerUnit;
    private BigDecimal totalAmount;
    private BigDecimal charges;
    private BigDecimal netAmount;
    private LocalDate transactionDate;
    private String notes;

    // For SELL transactions - realized gain/loss
    private BigDecimal realizedGain;
    private BigDecimal realizedGainPercent;

    /** A transaction plus its realised gain, if it is a SELL that the ledger has matched. */
    public static TransactionResponse fromEntity(Transaction transaction, Map<Long, Disposal> disposalsById) {
        TransactionResponse response = fromEntity(transaction);
        Disposal disposal = disposalsById.get(transaction.getId());
        if (disposal != null) {
            response.setRealizedGain(disposal.gain());
            response.setRealizedGainPercent(disposal.gainPercent());
        }
        return response;
    }

    public static TransactionResponse fromEntity(Transaction transaction) {
        return new TransactionResponse(
            transaction.getId(),
            transaction.getClerkUserId(),
            transaction.getHoldingId(),
            transaction.getTransactionType(),
            transaction.getAssetType(),
            transaction.getAssetName(),
            transaction.getAssetSymbol(),
            null, // exchange not in Transaction entity
            transaction.getQuantity(),
            transaction.getPricePerUnit(),
            transaction.getTotalAmount(),
            transaction.getCharges(),
            transaction.getNetAmount(),
            transaction.getTransactionDate(),
            transaction.getNotes(),
            null, // calculated separately for SELL
            null
        );
    }
}
