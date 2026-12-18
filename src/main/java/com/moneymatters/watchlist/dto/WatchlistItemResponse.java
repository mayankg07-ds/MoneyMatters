package com.moneymatters.watchlist.dto;

import com.moneymatters.watchlist.entity.WatchlistItem;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * A watchlist entry, optionally with a live quote. Quote fields are null when quotes
 * weren't requested or the price lookup failed.
 */
public record WatchlistItemResponse(
        Long id,
        String symbol,
        String yahooSymbol,
        String name,
        String exchange,
        String market,
        String type,
        String currency,
        LocalDateTime addedAt,
        BigDecimal price,
        BigDecimal change,
        BigDecimal changePercent
) {
    public static WatchlistItemResponse of(WatchlistItem item, BigDecimal price, BigDecimal change, BigDecimal changePercent) {
        return new WatchlistItemResponse(
                item.getId(), item.getTradingViewSymbol(), item.getYahooSymbol(), item.getName(),
                item.getExchange(), item.getMarket(), item.getAssetType(),
                "India".equals(item.getMarket()) ? "INR" : "USD",
                item.getAddedAt(), price, change, changePercent);
    }

    public static WatchlistItemResponse withoutQuote(WatchlistItem item) {
        return of(item, null, null, null);
    }
}
