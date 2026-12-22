package com.moneymatters.portfolio.service;

import com.moneymatters.common.exception.BusinessRuleException;
import com.moneymatters.portfolio.dto.PortfolioAnalyticsResponse;
import com.moneymatters.portfolio.dto.PortfolioAnalyticsResponse.AssetWiseAnalytics;
import com.moneymatters.portfolio.dto.PortfolioAnalyticsResponse.TopPerformer;
import com.moneymatters.portfolio.dto.PortfolioHistoryResponse;
import com.moneymatters.portfolio.entity.Holding;
import com.moneymatters.portfolio.entity.Transaction;
import com.moneymatters.portfolio.entity.Transaction.TransactionType;
import com.moneymatters.portfolio.repository.HoldingRepository;
import com.moneymatters.portfolio.repository.TransactionRepository;
import com.moneymatters.portfolio.util.LedgerCalculator;
import com.moneymatters.portfolio.util.LedgerCalculator.Position;
import com.moneymatters.portfolio.util.LedgerCalculator.UnitChange;
import com.moneymatters.portfolio.util.XIRRCalculator;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.cache.annotation.Caching;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.NavigableMap;
import java.util.TreeMap;
import java.util.function.Function;
import java.util.stream.Collectors;

import static java.math.BigDecimal.ZERO;

/**
 * Not @Transactional on purpose: history lookups call Yahoo, and a database connection
 * should not be held while waiting for the network.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class PortfolioAnalyticsServiceImpl implements PortfolioAnalyticsService {

    private static final BigDecimal HUNDRED = new BigDecimal(100);
    private static final int HISTORY_POINTS = 60;
    private static final int TOP_LIMIT = 5;

    private final HoldingRepository holdingRepository;
    private final TransactionRepository transactionRepository;
    private final StockPriceService stockPriceService;

    // ============================================================
    // ALL-TIME ANALYTICS
    // ============================================================

    @Override
    @Cacheable(value = "portfolioAnalytics", key = "#userId")
    public PortfolioAnalyticsResponse getPortfolioAnalytics(String userId) {
        List<Holding> holdings = holdingRepository.findActiveHoldingsByClerkUserId(userId);
        List<Transaction> transactions = transactionRepository.findByClerkUserId(userId);
        if (holdings.isEmpty() && transactions.isEmpty()) {
            return emptyAnalytics();
        }

        BigDecimal invested = sum(holdings, Holding::getTotalInvested);
        BigDecimal currentValue = sum(holdings, Holding::getCurrentValue);
        BigDecimal unrealized = currentValue.subtract(invested);
        BigDecimal dividends = netAmount(transactions, TransactionType.DIVIDEND);

        BigDecimal realized = ZERO;
        BigDecimal soldCost = ZERO;
        for (List<Transaction> ledger : bySymbol(transactions).values()) {
            Position position = LedgerCalculator.replay(ledger);
            realized = realized.add(position.realizedGain());
            soldCost = soldCost.add(position.soldCostBasis());
        }

        // Gain covers sold units too, so it is measured against everything ever invested
        BigDecimal totalGain = realized.add(unrealized);
        BigDecimal totalCost = invested.add(soldCost);

        LocalDate today = LocalDate.now();
        LocalDate first = transactions.stream()
            .filter(t -> t.getTransactionType() == TransactionType.BUY)
            .map(Transaction::getTransactionDate).min(Comparator.naturalOrder()).orElse(today);
        LocalDate last = transactions.stream()
            .map(Transaction::getTransactionDate).max(Comparator.naturalOrder()).orElse(today);
        long days = ChronoUnit.DAYS.between(first, today);

        List<CashFlow> flows = new ArrayList<>(cashFlows(transactions));
        flows.add(new CashFlow(today, currentValue));

        List<TopPerformer> performers = holdings.stream().map(h -> new TopPerformer(
            h.getAssetSymbol(), h.getAssetName(), h.getTotalInvested(), h.getCurrentValue(),
            h.getUnrealizedGain(), h.getUnrealizedGainPercent())).toList();

        return new PortfolioAnalyticsResponse(
            invested, currentValue, totalGain, percent(totalGain, totalCost),
            realized, unrealized,
            xirr(flows),
            XIRRCalculator.calculateAbsoluteReturn(invested, currentValue),
            annualised(totalCost, totalGain.add(dividends), days),
            first, last, (int) days, days / 365.0,
            assetWise(holdings, currentValue),
            topPerformers(performers, true), topPerformers(performers, false),
            dividends);
    }

    // ============================================================
    // DATE RANGE AND HISTORY
    // ============================================================

    @Override
    public PortfolioAnalyticsResponse getPortfolioAnalyticsForDateRange(
            String userId, LocalDate startDate, LocalDate endDate) {
        if (startDate.isAfter(endDate)) {
            throw new BusinessRuleException("Start date must not be after end date");
        }
        LocalDate end = endDate.isAfter(LocalDate.now()) ? LocalDate.now() : endDate;
        if (startDate.isAfter(end)) {
            throw new BusinessRuleException("Start date must not be in the future");
        }
        LocalDate dayBefore = startDate.minusDays(1);

        BigDecimal opening = ZERO, closing = ZERO, realized = ZERO;
        List<TopPerformer> performers = new ArrayList<>();
        Map<Holding.AssetType, List<TopPerformer>> byType = new TreeMap<>();
        List<Transaction> inRange = new ArrayList<>();

        for (AssetHistory asset : loadHistories(userId)) {
            List<Transaction> trades = asset.ledger.stream()
                .filter(t -> !t.getTransactionDate().isBefore(startDate) && !t.getTransactionDate().isAfter(end))
                .toList();
            BigDecimal open = asset.valueOn(dayBefore);
            BigDecimal close = asset.valueOn(end);
            if (trades.isEmpty() && open.signum() == 0 && close.signum() == 0) continue;

            inRange.addAll(trades);
            opening = opening.add(open);
            closing = closing.add(close);
            realized = realized.add(LedgerCalculator.replay(asset.ledger).disposals().stream()
                .filter(d -> !d.transaction().getTransactionDate().isBefore(startDate)
                    && !d.transaction().getTransactionDate().isAfter(end))
                .map(LedgerCalculator.Disposal::gain).reduce(ZERO, BigDecimal::add));

            BigDecimal put = open.add(netAmount(trades, TransactionType.BUY));
            BigDecimal gain = close.add(netAmount(trades, TransactionType.SELL)).subtract(put);
            Transaction any = asset.ledger.get(0);
            TopPerformer performer = new TopPerformer(any.getAssetSymbol(), any.getAssetName(),
                put, close, gain, percent(gain, put));
            performers.add(performer);
            byType.computeIfAbsent(any.getAssetType(), k -> new ArrayList<>()).add(performer);
        }
        if (performers.isEmpty()) {
            return emptyAnalytics();
        }

        BigDecimal totalPut = opening.add(netAmount(inRange, TransactionType.BUY));
        BigDecimal totalGain = closing.add(netAmount(inRange, TransactionType.SELL)).subtract(totalPut);
        BigDecimal dividends = netAmount(inRange, TransactionType.DIVIDEND);

        List<CashFlow> flows = new ArrayList<>();
        flows.add(new CashFlow(dayBefore, opening.negate()));
        flows.addAll(cashFlows(inRange));
        flows.add(new CashFlow(end, closing));

        // If the first purchase falls inside the range, time starts there
        LocalDate from = opening.signum() > 0 ? dayBefore : inRange.stream()
            .map(Transaction::getTransactionDate).min(Comparator.naturalOrder()).orElse(startDate);
        LocalDate last = inRange.stream()
            .map(Transaction::getTransactionDate).max(Comparator.naturalOrder()).orElse(null);
        long days = ChronoUnit.DAYS.between(from, end);
        BigDecimal finalClosing = closing;

        List<AssetWiseAnalytics> assets = byType.entrySet().stream().map(e -> {
            BigDecimal put = sum(e.getValue(), TopPerformer::getInvested);
            BigDecimal value = sum(e.getValue(), TopPerformer::getCurrentValue);
            BigDecimal gain = sum(e.getValue(), TopPerformer::getGain);
            return new AssetWiseAnalytics(e.getKey().name(), put, value, gain,
                percent(gain, put), allocation(value, finalClosing), e.getValue().size());
        }).toList();

        return new PortfolioAnalyticsResponse(
            totalPut, closing, totalGain, percent(totalGain, totalPut),
            realized, totalGain.subtract(realized),
            xirr(flows), percent(totalGain, totalPut),
            annualised(totalPut, totalGain.add(dividends), days),
            from, last, (int) days, days / 365.0,
            assets, topPerformers(performers, true), topPerformers(performers, false), dividends);
    }

    @Override
    public PortfolioHistoryResponse getPortfolioHistory(String userId, LocalDate startDate) {
        List<AssetHistory> assets = loadHistories(userId);
        LocalDate today = LocalDate.now();
        LocalDate first = assets.stream().flatMap(a -> a.ledger.stream())
            .map(Transaction::getTransactionDate).min(Comparator.naturalOrder()).orElse(null);
        if (first == null) {
            return new PortfolioHistoryResponse(List.of(), List.of());
        }
        LocalDate from = startDate == null || startDate.isBefore(first) ? first : startDate;
        if (from.isAfter(today)) {
            throw new BusinessRuleException("Start date must not be in the future");
        }

        long days = ChronoUnit.DAYS.between(from, today);
        long steps = Math.min(days, HISTORY_POINTS);
        List<PortfolioHistoryResponse.Point> points = new ArrayList<>();
        for (long i = 0; i <= steps; i++) {
            LocalDate date = steps == 0 ? today : from.plusDays(days * i / steps);
            points.add(new PortfolioHistoryResponse.Point(date,
                sum(assets, a -> a.positionOn(date).totalInvested()),
                sum(assets, a -> a.valueOn(date))));
        }
        return new PortfolioHistoryResponse(points,
            assets.stream().filter(a -> a.closes.isEmpty()).map(a -> a.ledger.get(0).getAssetSymbol()).toList());
    }

    /** One symbol's transactions with its historical prices. */
    private record AssetHistory(List<Transaction> ledger, Holding holding,
                                NavigableMap<LocalDate, BigDecimal> closes, List<UnitChange> unitChanges) {

        Position positionOn(LocalDate date) {
            return LedgerCalculator.replay(ledger.stream()
                .filter(t -> !t.getTransactionDate().isAfter(date)).toList());
        }

        BigDecimal valueOn(LocalDate date) {
            Position position = positionOn(date);
            if (!position.isOpen()) return ZERO;
            if (!date.isBefore(LocalDate.now()) && holding != null && holding.getCurrentPrice() != null) {
                return position.quantity().multiply(holding.getCurrentPrice()).setScale(2, RoundingMode.HALF_UP);
            }
            Map.Entry<LocalDate, BigDecimal> close = closes.floorEntry(date);
            if (close == null) return position.totalInvested();
            // Yahoo restates old prices for later splits and bonuses, so restate the units the same way
            BigDecimal units = position.quantity();
            for (UnitChange change : unitChanges) {
                if (change.date().isAfter(date)) units = units.multiply(change.factor());
            }
            return units.multiply(close.getValue()).setScale(2, RoundingMode.HALF_UP);
        }
    }

    private List<AssetHistory> loadHistories(String userId) {
        Map<String, Holding> holdings = holdingRepository.findByClerkUserId(userId).stream()
            .collect(Collectors.toMap(Holding::getAssetSymbol, Function.identity(), (a, b) -> a));
        return bySymbol(transactionRepository.findByClerkUserId(userId)).entrySet().parallelStream().map(e -> {
            Position position = LedgerCalculator.replay(e.getValue());
            Holding holding = holdings.get(e.getKey());
            NavigableMap<LocalDate, BigDecimal> closes = position.firstPurchaseDate() == null ? new TreeMap<>()
                : stockPriceService.getDailyCloses(
                    stockPriceService.toYahooSymbol(e.getKey(), holding != null ? holding.getExchange() : null),
                    position.firstPurchaseDate().minusDays(7)); // a week earlier, to cover holidays
            return new AssetHistory(e.getValue(), holding, closes, position.unitChanges());
        }).toList();
    }

    // ============================================================
    // CACHE
    // ============================================================

    @Override
    @Caching(evict = {
        @CacheEvict(value = "portfolioAnalytics", key = "#userId"),
        @CacheEvict(value = "aiPortfolioAnalysis", key = "#userId")
    })
    public void clearAnalyticsCache(String userId) {
        log.debug("Cleared analytics and AI analysis caches");
    }

    @Override
    @CacheEvict(value = "portfolioAnalytics", key = "#userId")
    public void clearAnalyticsAfterPriceChange(String userId) {
        log.debug("Cleared analytics cache");
    }

    // ============================================================
    // HELPERS
    // ============================================================

    private record CashFlow(LocalDate date, BigDecimal amount) {}

    /** Money out of the user's pocket is negative; money back is positive. */
    private static List<CashFlow> cashFlows(List<Transaction> transactions) {
        return transactions.stream()
            .filter(t -> t.getTransactionType() != TransactionType.BONUS
                && t.getTransactionType() != TransactionType.SPLIT)
            .sorted(LedgerCalculator.LEDGER_ORDER)
            .map(t -> new CashFlow(t.getTransactionDate(), t.getTransactionType() == TransactionType.BUY
                ? t.getNetAmount().negate() : t.getNetAmount()))
            .toList();
    }

    /** XIRR in percent, or zero when it is undefined (nothing invested, nothing returned, or a single day). */
    private static BigDecimal xirr(List<CashFlow> flows) {
        List<CashFlow> real = flows.stream().filter(f -> f.amount().signum() != 0).toList();
        boolean paid = real.stream().anyMatch(f -> f.amount().signum() < 0);
        boolean received = real.stream().anyMatch(f -> f.amount().signum() > 0);
        if (!paid || !received || real.stream().map(CashFlow::date).distinct().count() < 2) {
            return ZERO;
        }
        try {
            return XIRRCalculator.calculateXIRR(
                real.stream().map(CashFlow::date).toList(),
                real.stream().map(CashFlow::amount).toList());
        } catch (ArithmeticException e) {
            log.warn("XIRR has no solution: {}", e.getMessage());
            return ZERO;
        }
    }

    /** Annualised return. Under one year it is the plain return: annualising a few days gives absurd numbers. */
    private static BigDecimal annualised(BigDecimal cost, BigDecimal gain, long days) {
        return days < 365 ? percent(gain, cost)
            : XIRRCalculator.calculateCAGR(cost, cost.add(gain).max(ZERO), days / 365.0);
    }

    private static List<AssetWiseAnalytics> assetWise(List<Holding> holdings, BigDecimal totalValue) {
        return holdings.stream()
            .collect(Collectors.groupingBy(Holding::getAssetType, TreeMap::new, Collectors.toList()))
            .entrySet().stream().map(e -> {
                BigDecimal invested = sum(e.getValue(), Holding::getTotalInvested);
                BigDecimal value = sum(e.getValue(), Holding::getCurrentValue);
                BigDecimal gain = value.subtract(invested);
                return new AssetWiseAnalytics(e.getKey().name(), invested, value, gain,
                    percent(gain, invested), allocation(value, totalValue), e.getValue().size());
            }).toList();
    }

    /** Gainers are only those in profit and losers only those in loss, so a holding is never in both lists. */
    private static List<TopPerformer> topPerformers(List<TopPerformer> all, boolean gainers) {
        Comparator<TopPerformer> ascending = Comparator.comparing(TopPerformer::getGainPercent);
        return all.stream()
            .filter(p -> gainers ? p.getGainPercent().signum() > 0 : p.getGainPercent().signum() < 0)
            .sorted(gainers ? ascending.reversed() : ascending)
            .limit(TOP_LIMIT)
            .toList();
    }

    private static Map<String, List<Transaction>> bySymbol(List<Transaction> transactions) {
        return transactions.stream()
            .collect(Collectors.groupingBy(Transaction::getAssetSymbol, TreeMap::new, Collectors.toList()));
    }

    private static BigDecimal netAmount(List<Transaction> transactions, TransactionType type) {
        return transactions.stream().filter(t -> t.getTransactionType() == type)
            .map(Transaction::getNetAmount).reduce(ZERO, BigDecimal::add);
    }

    private static <T> BigDecimal sum(Collection<T> items, Function<T, BigDecimal> field) {
        return items.stream().map(field).filter(v -> v != null).reduce(ZERO, BigDecimal::add);
    }

    private static BigDecimal percent(BigDecimal part, BigDecimal whole) {
        return whole.signum() > 0 ? part.multiply(HUNDRED).divide(whole, 4, RoundingMode.HALF_UP) : ZERO;
    }

    private static BigDecimal allocation(BigDecimal value, BigDecimal total) {
        return percent(value, total).setScale(2, RoundingMode.HALF_UP);
    }

    private static PortfolioAnalyticsResponse emptyAnalytics() {
        return new PortfolioAnalyticsResponse(
            ZERO, ZERO, ZERO, ZERO, ZERO, ZERO, ZERO, ZERO, ZERO,
            null, null, 0, 0.0,
            List.of(), List.of(), List.of(), ZERO);
    }
}
