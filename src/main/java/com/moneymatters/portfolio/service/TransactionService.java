package com.moneymatters.portfolio.service;

import com.moneymatters.portfolio.dto.FIFOCalculationResult;
import com.moneymatters.portfolio.dto.TransactionRequest;
import com.moneymatters.portfolio.dto.TransactionResponse;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface TransactionService {

    TransactionResponse recordTransaction(String clerkUserId, TransactionRequest request);

    List<TransactionResponse> getUserTransactions(String clerkUserId);

    List<TransactionResponse> getTransactionsBySymbol(String clerkUserId, String assetSymbol);

    List<TransactionResponse> getTransactionsByDateRange(
        String clerkUserId, LocalDate startDate, LocalDate endDate);

    FIFOCalculationResult calculateFIFOGain(String clerkUserId, String assetSymbol,
        BigDecimal quantityToSell, BigDecimal salePrice);

    /** Deletes the transaction and reverses its effect on the holding. */
    void deleteTransaction(String clerkUserId, Long transactionId);
}
