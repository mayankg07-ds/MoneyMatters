package com.moneymatters.watchlist.service;

import com.moneymatters.market.dto.StockSearchResult;
import com.moneymatters.market.service.MarketSearchService;
import com.moneymatters.portfolio.service.StockPriceService;
import com.moneymatters.watchlist.dto.WatchlistItemResponse;
import com.moneymatters.watchlist.entity.WatchlistItem;
import com.moneymatters.watchlist.repository.WatchlistRepository;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

@Service
@Slf4j
public class WatchlistService {

    public static final int MAX_ITEMS = 30;
    private static final long QUOTE_TIMEOUT_SECONDS = 5;

    private final WatchlistRepository repository;
    private final MarketSearchService marketSearchService;
    private final StockPriceService stockPriceService;
    private final ExecutorService quoteExecutor = Executors.newFixedThreadPool(8, r -> {
        Thread t = new Thread(r, "watchlist-quotes");
        t.setDaemon(true);
        return t;
    });

    public WatchlistService(WatchlistRepository repository,
                            MarketSearchService marketSearchService,
                            StockPriceService stockPriceService) {
        this.repository = repository;
        this.marketSearchService = marketSearchService;
        this.stockPriceService = stockPriceService;
    }

    @PreDestroy
    void shutdown() {
        quoteExecutor.shutdownNow();
    }

    /** The user's watchlist, newest first. With quotes, prices are fetched in parallel; a failed quote leaves price fields null. */
    @Transactional(readOnly = true)
    public List<WatchlistItemResponse> list(String clerkUserId, boolean withQuotes) {
        List<WatchlistItem> items = repository.findByClerkUserIdOrderByAddedAtDescIdDesc(clerkUserId);
        if (!withQuotes) return items.stream().map(WatchlistItemResponse::withoutQuote).toList();

        List<CompletableFuture<WatchlistItemResponse>> futures = items.stream()
                .map(item -> CompletableFuture
                        .supplyAsync(() -> withQuote(item), quoteExecutor)
                        .completeOnTimeout(WatchlistItemResponse.withoutQuote(item), QUOTE_TIMEOUT_SECONDS, TimeUnit.SECONDS)
                        .exceptionally(e -> WatchlistItemResponse.withoutQuote(item)))
                .toList();
        return futures.stream().map(CompletableFuture::join).toList();
    }

    private WatchlistItemResponse withQuote(WatchlistItem item) {
        StockPriceService.StockDetails d = stockPriceService.getStockDetails(item.getYahooSymbol());
        if (d == null) return WatchlistItemResponse.withoutQuote(item);
        return WatchlistItemResponse.of(item, d.currentPrice(), d.change(), d.changePercent());
    }

    /**
     * Adds a symbol (idempotent). Name, Yahoo symbol and exchange come from a server-side lookup.
     *
     * @throws InvalidSymbolException      malformed or unknown symbol
     * @throws WatchlistFullException      the user already has {@link #MAX_ITEMS} items
     * @throws MarketSearchService.MarketSearchException lookup service unreachable
     *
     * Deliberately not @Transactional: each repository call runs in its own transaction, so if a
     * concurrent add trips the unique constraint, the follow-up read below still works.
     */
    public AddResult add(String clerkUserId, String symbol) {
        String normalized = MarketSearchService.normalizeSymbol(symbol);
        if (normalized == null) throw new InvalidSymbolException("Invalid symbol: " + symbol);

        Optional<WatchlistItem> existing = repository.findByClerkUserIdAndTradingViewSymbol(clerkUserId, normalized);
        if (existing.isPresent()) return new AddResult(WatchlistItemResponse.withoutQuote(existing.get()), false);

        StockSearchResult resolved = marketSearchService.resolve(normalized)
                .orElseThrow(() -> new InvalidSymbolException("Unknown symbol: " + symbol));

        // a bare ticker (e.g. AAPL) may resolve to a symbol that's already saved (NASDAQ:AAPL)
        existing = repository.findByClerkUserIdAndTradingViewSymbol(clerkUserId, resolved.tradingViewSymbol());
        if (existing.isPresent()) return new AddResult(WatchlistItemResponse.withoutQuote(existing.get()), false);

        if (repository.countByClerkUserId(clerkUserId) >= MAX_ITEMS) {
            throw new WatchlistFullException("Watchlist is full (max " + MAX_ITEMS + " stocks)");
        }

        WatchlistItem item = WatchlistItem.builder()
                .clerkUserId(clerkUserId)
                .tradingViewSymbol(resolved.tradingViewSymbol())
                .yahooSymbol(resolved.yahooSymbol())
                .name(resolved.name())
                .exchange(resolved.exchange())
                .market(resolved.market())
                .assetType(resolved.type())
                .build();
        try {
            return new AddResult(WatchlistItemResponse.withoutQuote(repository.saveAndFlush(item)), true);
        } catch (DataIntegrityViolationException e) {
            // concurrent add of the same symbol: the unique constraint won the race
            WatchlistItem winner = repository.findByClerkUserIdAndTradingViewSymbol(clerkUserId, resolved.tradingViewSymbol())
                    .orElseThrow(() -> e);
            return new AddResult(WatchlistItemResponse.withoutQuote(winner), false);
        }
    }

    /** Removes a symbol (idempotent). @return true if something was removed */
    @Transactional
    public boolean remove(String clerkUserId, String symbol) {
        String normalized = MarketSearchService.normalizeSymbol(symbol);
        if (normalized == null) throw new InvalidSymbolException("Invalid symbol: " + symbol);
        return repository.deleteByClerkUserIdAndTradingViewSymbol(clerkUserId, normalized) > 0;
    }

    public record AddResult(WatchlistItemResponse item, boolean created) {}

    public static class InvalidSymbolException extends RuntimeException {
        public InvalidSymbolException(String message) { super(message); }
    }

    public static class WatchlistFullException extends RuntimeException {
        public WatchlistFullException(String message) { super(message); }
    }
}
