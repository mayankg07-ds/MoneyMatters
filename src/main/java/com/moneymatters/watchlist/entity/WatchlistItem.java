package com.moneymatters.watchlist.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/** A stock a user follows on the Markets hub. One row per (user, symbol). */
@Entity
@Table(name = "watchlist_items",
        uniqueConstraints = @UniqueConstraint(name = "uk_watchlist_user_symbol",
                columnNames = {"user_id", "trading_view_symbol"}),
        indexes = @Index(name = "idx_watchlist_user", columnList = "user_id"))
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class WatchlistItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false, length = 255)
    private String clerkUserId;

    /** e.g. BSE:TCS, NASDAQ:AAPL — the key used by the TradingView widgets. */
    @Column(name = "trading_view_symbol", nullable = false, length = 50)
    private String tradingViewSymbol;

    /** e.g. TCS.NS, AAPL — used for live quotes and the portfolio module. */
    @Column(name = "yahoo_symbol", nullable = false, length = 50)
    private String yahooSymbol;

    @Column(name = "name", length = 150)
    private String name;

    /** NSE, BSE, NASDAQ, NYSE… */
    @Column(name = "exchange", length = 20)
    private String exchange;

    /** India or US. */
    @Column(name = "market", length = 10)
    private String market;

    /** Stock or ETF. */
    @Column(name = "asset_type", length = 10)
    private String assetType;

    @Column(name = "added_at", nullable = false)
    private LocalDateTime addedAt;

    @PrePersist
    protected void onCreate() {
        if (addedAt == null) addedAt = LocalDateTime.now();
    }
}
