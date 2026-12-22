package com.moneymatters.portfolio.service;

import com.moneymatters.common.exception.BusinessRuleException;
import com.moneymatters.common.exception.NotFoundException;
import com.moneymatters.portfolio.dto.FIFOCalculationResult;
import com.moneymatters.portfolio.dto.TransactionRequest;
import com.moneymatters.portfolio.dto.TransactionResponse;
import com.moneymatters.portfolio.entity.Transaction;
import com.moneymatters.portfolio.entity.Transaction.TransactionType;
import com.moneymatters.portfolio.repository.TransactionRepository;
import com.moneymatters.portfolio.util.LedgerCalculator;
import com.moneymatters.portfolio.util.LedgerCalculator.Disposal;
import com.moneymatters.portfolio.util.LedgerCalculator.Position;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
@Slf4j
public class TransactionServiceImpl implements TransactionService {

    private final TransactionRepository transactionRepository;
    private final PortfolioLedgerService ledgerService;

    @Override
    @Transactional
    public TransactionResponse recordTransaction(String clerkUserId, TransactionRequest request) {
        TransactionType type = request.getTransactionType();
        boolean freeUnits = type == TransactionType.BONUS || type == TransactionType.SPLIT;

        BigDecimal price = freeUnits ? BigDecimal.ZERO : request.getPricePerUnit();
        BigDecimal charges = request.getCharges() != null ? request.getCharges() : BigDecimal.ZERO;
        BigDecimal total = request.getQuantity().multiply(price).setScale(2, RoundingMode.HALF_UP);
        // Charges increase what a buyer pays and reduce what a seller (or dividend receiver) gets
        BigDecimal net = type == TransactionType.SELL || type == TransactionType.DIVIDEND
            ? total.subtract(charges) : total.add(charges);

        Transaction transaction = Transaction.builder()
            .clerkUserId(clerkUserId)
            .transactionType(type)
            .assetType(request.getAssetType())
            .assetName(request.getAssetName().trim())
            .assetSymbol(normalizeSymbol(request.getAssetSymbol()))
            .quantity(request.getQuantity())
            .pricePerUnit(price)
            .totalAmount(total)
            .charges(charges)
            .netAmount(net)
            .transactionDate(request.getTransactionDate())
            .notes(request.getNotes())
            .build();

        Position position = ledgerService.record(transaction, request.getExchange());
        log.info("Recorded {} transaction {}", type, transaction.getId());
        return TransactionResponse.fromEntity(transaction, byTransactionId(position.disposals().stream()));
    }

    @Override
    @Transactional(readOnly = true)
    public List<TransactionResponse> getUserTransactions(String clerkUserId) {
        List<Transaction> transactions = transactionRepository
            .findByClerkUserIdOrderByTransactionDateDescIdDesc(clerkUserId);
        return toResponses(transactions, transactions);
    }

    @Override
    @Transactional(readOnly = true)
    public List<TransactionResponse> getTransactionsBySymbol(String clerkUserId, String assetSymbol) {
        List<Transaction> transactions = transactionRepository
            .findByClerkUserIdAndAssetSymbol(clerkUserId, normalizeSymbol(assetSymbol));
        return toResponses(transactions, transactions);
    }

    @Override
    @Transactional(readOnly = true)
    public List<TransactionResponse> getTransactionsByDateRange(
            String clerkUserId, LocalDate startDate, LocalDate endDate) {
        if (startDate.isAfter(endDate)) {
            throw new BusinessRuleException("Start date must not be after end date");
        }
        // Gains depend on earlier purchases, so match against the full history and show only the range
        return toResponses(
            transactionRepository.findByClerkUserIdAndDateRange(clerkUserId, startDate, endDate),
            transactionRepository.findByClerkUserId(clerkUserId));
    }

    @Override
    @Transactional(readOnly = true)
    public FIFOCalculationResult calculateFIFOGain(
            String clerkUserId, String assetSymbol, BigDecimal quantityToSell, BigDecimal salePrice) {
        if (quantityToSell.signum() <= 0 || salePrice.signum() < 0) {
            throw new BusinessRuleException("Quantity must be positive and sale price cannot be negative");
        }
        String symbol = normalizeSymbol(assetSymbol);
        List<Transaction> ledger = new ArrayList<>(
            transactionRepository.findByClerkUserIdAndAssetSymbol(clerkUserId, symbol));
        if (ledger.stream().noneMatch(t -> t.getTransactionType() == TransactionType.BUY)) {
            throw new NotFoundException("No purchase history found for " + symbol);
        }

        // Pretend to sell today and read the result of that last disposal; nothing is saved
        ledger.add(Transaction.builder()
            .transactionType(TransactionType.SELL)
            .assetSymbol(symbol)
            .quantity(quantityToSell)
            .pricePerUnit(salePrice)
            .totalAmount(quantityToSell.multiply(salePrice).setScale(2, RoundingMode.HALF_UP))
            .transactionDate(LocalDate.now())
            .build());
        List<Disposal> disposals = LedgerCalculator.replay(ledger).disposals();
        Disposal sale = disposals.get(disposals.size() - 1);
        return new FIFOCalculationResult(
            sale.gain(), sale.gainPercent(), sale.proceeds(), sale.costBasis(), sale.batches());
    }

    @Override
    @Transactional
    public void deleteTransaction(String clerkUserId, Long transactionId) {
        Transaction transaction = transactionRepository.findByIdAndClerkUserId(transactionId, clerkUserId)
            .orElseThrow(() -> new NotFoundException("Transaction not found: " + transactionId));
        ledgerService.remove(transaction);
        log.info("Deleted transaction {}", transactionId);
    }

    static String normalizeSymbol(String symbol) {
        return symbol.trim().toUpperCase();
    }

    private static List<TransactionResponse> toResponses(List<Transaction> shown, List<Transaction> history) {
        Map<Long, Disposal> disposals = byTransactionId(history.stream()
            .collect(Collectors.groupingBy(Transaction::getAssetSymbol))
            .values().stream()
            .flatMap(ledger -> LedgerCalculator.replay(ledger).disposals().stream()));
        return shown.stream().map(t -> TransactionResponse.fromEntity(t, disposals)).toList();
    }

    private static Map<Long, Disposal> byTransactionId(Stream<Disposal> disposals) {
        return disposals.collect(Collectors.toMap(d -> d.transaction().getId(), d -> d));
    }
}
