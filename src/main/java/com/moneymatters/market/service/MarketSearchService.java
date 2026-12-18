package com.moneymatters.market.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.moneymatters.market.dto.StockSearchResult;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Stock search backed by Yahoo Finance's public search endpoint (no API key).
 * Keeps only Indian (NSE/BSE) and US (NASDAQ/NYSE) stocks and ETFs and maps each hit
 * to both a TradingView symbol (for the Markets widgets) and a Yahoo symbol (for the portfolio).
 *
 * Indian stocks are mapped to BSE on the TradingView side because TradingView's free
 * embeds do not serve NSE data.
 */
@Service
@Slf4j
public class MarketSearchService {

    private static final String YAHOO_SEARCH_URL =
            "https://query1.finance.yahoo.com/v1/finance/search?q=%s&quotesCount=20&newsCount=0&listsCount=0";
    private static final String USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36";
    private static final Duration TIMEOUT = Duration.ofSeconds(5);

    /** Yahoo exchange code → [TradingView prefix, display name, market]. */
    private static final Map<String, String[]> EXCHANGES = Map.ofEntries(
            Map.entry("NSI", new String[]{"BSE", "NSE", "India"}),
            Map.entry("BSE", new String[]{"BSE", "BSE", "India"}),
            Map.entry("NMS", new String[]{"NASDAQ", "NASDAQ", "US"}),
            Map.entry("NGM", new String[]{"NASDAQ", "NASDAQ", "US"}),
            Map.entry("NCM", new String[]{"NASDAQ", "NASDAQ", "US"}),
            Map.entry("NAS", new String[]{"NASDAQ", "NASDAQ", "US"}),
            Map.entry("NYQ", new String[]{"NYSE", "NYSE", "US"}),
            Map.entry("NYS", new String[]{"NYSE", "NYSE", "US"}),
            Map.entry("ASE", new String[]{"AMEX", "NYSE American", "US"}),
            Map.entry("PCX", new String[]{"AMEX", "NYSE Arca", "US"})
    );

    private static final Map<String, String> TYPES = Map.of("EQUITY", "Stock", "ETF", "ETF");

    /** Optional EXCHANGE: prefix, then a ticker of letters/digits and _ & - . */
    private static final Pattern SYMBOL_PATTERN =
            Pattern.compile("^(?:(?:BSE|NASDAQ|NYSE|AMEX):)?[A-Z0-9][A-Z0-9_&.\\-]{0,24}$");

    private final HttpClient httpClient = HttpClient.newBuilder().connectTimeout(TIMEOUT).build();
    private final ObjectMapper objectMapper = new ObjectMapper();

    /**
     * Searches Yahoo Finance. Failures throw {@link MarketSearchException} so they are never cached.
     *
     * @param query already-trimmed, non-blank query
     * @param limit max results (1–20)
     */
    @Cacheable(value = "marketSearch", key = "#query.toLowerCase() + ':' + #limit")
    public List<StockSearchResult> search(String query, int limit) {
        String url = String.format(YAHOO_SEARCH_URL, URLEncoder.encode(query, StandardCharsets.UTF_8));
        HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                .header("User-Agent", USER_AGENT)
                .timeout(TIMEOUT)
                .GET()
                .build();
        try {
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) {
                throw new MarketSearchException("Yahoo search returned HTTP " + response.statusCode());
            }
            return parseResults(response.body(), limit);
        } catch (MarketSearchException e) {
            throw e;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new MarketSearchException("Search was interrupted", e);
        } catch (Exception e) {
            throw new MarketSearchException("Yahoo search failed: " + e.getMessage(), e);
        }
    }

    /**
     * Resolves one symbol to its full details (name, Yahoo symbol, exchange…) by searching Yahoo
     * and picking the exact match. Accepts "BSE:M_M", "NSE:TCS" (treated as BSE), "NASDAQ:AAPL"
     * or a bare ticker ("AAPL"). Indian tickers whose "_" stood for "&" or "-" are retried with those.
     *
     * @return the match, or empty if the symbol is malformed or unknown
     * @throws MarketSearchException if Yahoo is unreachable (never cached)
     */
    @Cacheable(value = "marketResolve", key = "#symbol.trim().toUpperCase()")
    public Optional<StockSearchResult> resolve(String symbol) {
        String normalized = normalizeSymbol(symbol);
        if (normalized == null) return Optional.empty();

        boolean bare = !normalized.contains(":");
        String ticker = bare ? normalized : normalized.substring(normalized.indexOf(':') + 1);

        // "_" in a TradingView ticker may stand for "&" or "-" (M&M → M_M, BAJAJ-AUTO → BAJAJ_AUTO).
        // For Indian symbols the exact Yahoo form ("M&M.NS") is tried first: Yahoo's search
        // ignores symbols like "M&M" on their own but matches them with the suffix.
        Set<String> variants = new LinkedHashSet<>(List.of(ticker, ticker.replace('_', '&'), ticker.replace('_', '-')));
        Set<String> queries = new LinkedHashSet<>();
        if (normalized.startsWith("BSE:")) variants.forEach(v -> queries.add(v + ".NS"));
        queries.addAll(variants);
        for (String q : queries) {
            for (StockSearchResult r : search(q, 20)) {
                String rTicker = r.tradingViewSymbol().substring(r.tradingViewSymbol().indexOf(':') + 1);
                if (bare ? rTicker.equals(ticker) : r.tradingViewSymbol().equals(normalized)) {
                    return Optional.of(r);
                }
            }
        }
        return Optional.empty();
    }

    /**
     * Upper-cases, strips spaces and maps NSE: to BSE: (TradingView embeds have no NSE data).
     * @return the normalized symbol, or null if it isn't a plausible symbol
     */
    public static String normalizeSymbol(String symbol) {
        if (symbol == null) return null;
        String s = symbol.trim().toUpperCase().replaceAll("\\s+", "");
        if (s.startsWith("NSE:")) s = "BSE:" + s.substring(4);
        return SYMBOL_PATTERN.matcher(s).matches() ? s : null;
    }

    /**
     * Filters, de-duplicates and maps a raw Yahoo search response.
     * Indian results come first, then US; Yahoo's relevance order is kept within each market.
     */
    public List<StockSearchResult> parseResults(String json, int limit) {
        JsonNode quotes;
        try {
            quotes = objectMapper.readTree(json).path("quotes");
        } catch (Exception e) {
            throw new MarketSearchException("Unreadable Yahoo search response", e);
        }

        // keyed by TradingView symbol so NSE + BSE listings of one company collapse into one hit
        Map<String, StockSearchResult> india = new LinkedHashMap<>();
        Map<String, StockSearchResult> us = new LinkedHashMap<>();

        for (JsonNode q : quotes) {
            String yahooSymbol = q.path("symbol").asText("");
            String[] exchange = EXCHANGES.get(q.path("exchange").asText(""));
            String type = TYPES.get(q.path("quoteType").asText(""));
            if (yahooSymbol.isEmpty() || exchange == null || type == null) continue;

            String name = firstNonBlank(q.path("shortname").asText(null), q.path("longname").asText(null), yahooSymbol);
            boolean isIndia = "India".equals(exchange[2]);

            String ticker = isIndia ? yahooSymbol.replaceFirst("\\.(NS|BO)$", "") : yahooSymbol;
            // BSE-only listings often use numeric scrip codes (500325.BO) that TradingView can't resolve
            if (isIndia && ticker.matches("\\d+")) continue;
            String tvSymbol = exchange[0] + ":" + ticker.replaceAll("[&-]", "_");

            StockSearchResult hit = new StockSearchResult(name, tvSymbol, yahooSymbol, exchange[1], exchange[2], type);
            Map<String, StockSearchResult> bucket = isIndia ? india : us;
            StockSearchResult existing = bucket.get(tvSymbol);
            if (existing == null) {
                bucket.put(tvSymbol, hit);
            } else if (isIndia && existing.yahooSymbol().endsWith(".BO") && yahooSymbol.endsWith(".NS")) {
                // prefer the NSE listing: the portfolio module defaults to NSE prices
                bucket.put(tvSymbol, hit);
            }
        }

        List<StockSearchResult> results = new ArrayList<>(india.values());
        results.addAll(us.values());
        return results.size() > limit ? results.subList(0, limit) : results;
    }

    private static String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) return v.trim();
        }
        return "";
    }

    public static class MarketSearchException extends RuntimeException {
        public MarketSearchException(String message) { super(message); }
        public MarketSearchException(String message, Throwable cause) { super(message, cause); }
    }
}
