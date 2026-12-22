package com.moneymatters.portfolio.service;

import com.moneymatters.common.exception.BusinessRuleException;
import com.moneymatters.common.exception.ConflictException;
import com.moneymatters.portfolio.entity.Holding;
import com.moneymatters.portfolio.entity.Transaction;
import com.moneymatters.portfolio.repository.HoldingRepository;
import com.moneymatters.portfolio.repository.TransactionRepository;
import com.moneymatters.portfolio.util.LedgerCalculator;
import com.moneymatters.portfolio.util.LedgerCalculator.Position;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

/**
 * The only place that writes transactions and derives holdings from them.
 * Both HoldingService and TransactionService go through here.
 */
@Service
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
public class PortfolioLedgerService {

    private final HoldingRepository holdingRepository;
    private final TransactionRepository transactionRepository;
    private final StockPriceService stockPriceService;
    private final PortfolioAnalyticsService analyticsService;

    /** Validates the transaction against the history, saves it and rebuilds the holding. */
    public Position record(Transaction transaction, String exchange) {
        String user = transaction.getClerkUserId();
        String symbol = transaction.getAssetSymbol();
        // Locks the holding row, so two parallel SELLs cannot both pass the quantity check
        Holding holding = holdingRepository.findForUpdate(user, symbol).orElse(null);

        List<Transaction> ledger = new ArrayList<>(transactionRepository.findByClerkUserIdAndAssetSymbol(user, symbol));
        ledger.add(transaction);
        LedgerCalculator.replay(ledger); // throws before anything is written if the history would be impossible

        transactionRepository.save(transaction);
        Position position = LedgerCalculator.replay(ledger); // again, now that the id (used for ordering) is known

        if (holding == null && position.isOpen()) {
            holding = new Holding();
            holding.setClerkUserId(user);
            holding.setAssetSymbol(symbol);
            holding.setAssetType(transaction.getAssetType());
            holding.setAssetName(transaction.getAssetName());
            holding.setExchange(exchange);
        }
        if (holding != null) {
            apply(holding, position);
            transaction.setHoldingId(holding.getId());
        }
        analyticsService.clearAnalyticsCache(user);
        return position;
    }

    /** Deletes a transaction and rebuilds the holding as if it had never happened. */
    public void remove(Transaction transaction) {
        String user = transaction.getClerkUserId();
        String symbol = transaction.getAssetSymbol();
        Holding holding = holdingRepository.findForUpdate(user, symbol).orElse(null);

        List<Transaction> ledger = new ArrayList<>(transactionRepository.findByClerkUserIdAndAssetSymbol(user, symbol));
        ledger.removeIf(t -> t.getId().equals(transaction.getId()));

        Position position;
        try {
            position = LedgerCalculator.replay(ledger);
        } catch (BusinessRuleException e) {
            throw new ConflictException("This " + transaction.getTransactionType() + " cannot be deleted because later "
                + symbol + " transactions depend on it. Delete those first.");
        }

        transactionRepository.delete(transaction);
        if (holding != null) {
            if (position.firstPurchaseDate() == null) {
                ledger.forEach(t -> t.setHoldingId(null));
                holdingRepository.delete(holding);
            } else {
                apply(holding, position);
            }
        }
        analyticsService.clearAnalyticsCache(user);
    }

    /** Recomputes a holding after its transactions were edited. */
    public void rebuild(Holding holding) {
        apply(holding, LedgerCalculator.replay(transactionRepository
            .findByClerkUserIdAndAssetSymbol(holding.getClerkUserId(), holding.getAssetSymbol())));
        analyticsService.clearAnalyticsCache(holding.getClerkUserId());
    }

    private void apply(Holding holding, Position position) {
        holding.setQuantity(position.quantity());
        holding.setTotalInvested(position.totalInvested());
        holding.setPurchaseDate(position.firstPurchaseDate());
        // A fully sold holding stays for its history but is hidden from the portfolio
        holding.setActive(position.isOpen());
        if (position.isOpen()) holding.setAvgBuyPrice(position.avgBuyPrice());

        BigDecimal price = holding.getCurrentPrice();
        if (price == null) {
            price = stockPriceService.getCurrentPrice(
                stockPriceService.toYahooSymbol(holding.getAssetSymbol(), holding.getExchange()));
        }
        holding.applyPrice(price != null ? price : holding.getAvgBuyPrice());
        holdingRepository.save(holding);
    }
}
