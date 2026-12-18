package com.moneymatters.market.controller;

import com.moneymatters.common.dto.ApiResponse;
import com.moneymatters.market.dto.StockSearchResult;
import com.moneymatters.market.service.MarketSearchService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Market data endpoints for the Markets hub. Read-only: requires a valid JWT
 * (SecurityConfig) but stores nothing per user.
 */
@RestController
@RequestMapping("/v1/market")
@RequiredArgsConstructor
@Slf4j
public class MarketController {

    private static final int MAX_QUERY_LENGTH = 50;
    private static final int MAX_LIMIT = 20;

    private final MarketSearchService marketSearchService;

    @GetMapping("/search")
    public ResponseEntity<ApiResponse<List<StockSearchResult>>> search(
            @RequestParam(name = "q", required = false, defaultValue = "") String q,
            @RequestParam(name = "limit", required = false, defaultValue = "10") int limit) {

        String query = q.trim();
        if (query.isEmpty() || query.length() > MAX_QUERY_LENGTH) {
            return ResponseEntity.badRequest().body(new ApiResponse<>(false, List.of(),
                    "Query must be 1-" + MAX_QUERY_LENGTH + " characters"));
        }
        int safeLimit = Math.max(1, Math.min(limit, MAX_LIMIT));

        try {
            List<StockSearchResult> results = marketSearchService.search(query, safeLimit);
            return ResponseEntity.ok(new ApiResponse<>(true, results, results.size() + " result(s)"));
        } catch (MarketSearchService.MarketSearchException e) {
            log.warn("Market search failed for '{}': {}", query, e.getMessage());
            return ResponseEntity.ok(new ApiResponse<>(false, List.of(), "Search is temporarily unavailable"));
        }
    }

    /** Full details for one symbol, e.g. BSE:M_M → Mahindra &amp; Mahindra / M&amp;M.NS / NSE. */
    @GetMapping("/resolve")
    public ResponseEntity<ApiResponse<StockSearchResult>> resolve(
            @RequestParam(name = "symbol", required = false, defaultValue = "") String symbol) {

        if (MarketSearchService.normalizeSymbol(symbol) == null) {
            return ResponseEntity.badRequest().body(new ApiResponse<>(false, null, "Invalid symbol"));
        }
        try {
            return marketSearchService.resolve(symbol)
                    .map(r -> ResponseEntity.ok(new ApiResponse<>(true, r, "Resolved")))
                    .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND)
                            .body(new ApiResponse<>(false, null, "Symbol not found: " + symbol)));
        } catch (MarketSearchService.MarketSearchException e) {
            log.warn("Market resolve failed for '{}': {}", symbol, e.getMessage());
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(new ApiResponse<>(false, null, "Lookup is temporarily unavailable"));
        }
    }
}
