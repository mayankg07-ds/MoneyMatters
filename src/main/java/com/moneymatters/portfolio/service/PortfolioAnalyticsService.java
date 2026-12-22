package com.moneymatters.portfolio.service;

import com.moneymatters.portfolio.dto.PortfolioAnalyticsResponse;
import com.moneymatters.portfolio.dto.PortfolioHistoryResponse;

import java.time.LocalDate;

public interface PortfolioAnalyticsService {

    PortfolioAnalyticsResponse getPortfolioAnalytics(String userId);

    /** Performance within the range only: opening value and purchases in, sales, dividends and closing value out. */
    PortfolioAnalyticsResponse getPortfolioAnalyticsForDateRange(
        String userId, LocalDate startDate, LocalDate endDate);

    /** Portfolio value over time, from the user's transactions and historical closing prices. */
    PortfolioHistoryResponse getPortfolioHistory(String userId, LocalDate startDate);

    /** Call after any holding or transaction change: drops cached analytics and the cached AI analysis. */
    void clearAnalyticsCache(String userId);

    /** Call after a price refresh: the figures change, but the AI analysis is still valid. */
    void clearAnalyticsAfterPriceChange(String userId);
}
