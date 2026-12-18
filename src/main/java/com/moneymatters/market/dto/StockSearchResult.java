package com.moneymatters.market.dto;

/**
 * One stock search hit.
 *
 * @param name              company / fund name
 * @param tradingViewSymbol symbol for the TradingView widgets, e.g. BSE:HDFCBANK, NASDAQ:AAPL
 * @param yahooSymbol       Yahoo Finance symbol used by the portfolio module, e.g. HDFCBANK.NS, AAPL
 * @param exchange          display exchange: NSE, BSE, NASDAQ, NYSE, NYSE Arca
 * @param market            India or US
 * @param type              Stock or ETF
 */
public record StockSearchResult(
        String name,
        String tradingViewSymbol,
        String yahooSymbol,
        String exchange,
        String market,
        String type
) {}
