package com.moneymatters.portfolio.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.NavigableMap;
import java.util.TreeMap;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@Service
@Slf4j
public class StockPriceService {

    private static final String YAHOO_CHART_URL = "https://query1.finance.yahoo.com/v8/finance/chart/%s?";
    private static final Duration TIMEOUT = Duration.ofSeconds(5);
    private static final String USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36";
    
    private final HttpClient httpClient = HttpClient.newBuilder().connectTimeout(TIMEOUT).build();
    private final ExecutorService executor = Executors.newFixedThreadPool(8, r -> {
        Thread t = new Thread(r, "stock-prices");
        t.setDaemon(true);
        return t;
    });
    private final ObjectMapper objectMapper = new ObjectMapper();

    @PreDestroy
    void shutdown() {
        executor.shutdownNow();
    }

    /** Current price, cached for a few minutes. Returns null (never cached) if Yahoo has no answer. */
    @Cacheable(value = "stockPrices", key = "#symbol", unless = "#result == null")
    public BigDecimal getCurrentPrice(String symbol) {
        return fetchPrice(symbol);
    }

    /** Live prices for several symbols, fetched in parallel and never from the cache. Failed symbols are left out. */
    public Map<String, BigDecimal> fetchLivePrices(List<String> symbols) {
        Map<String, CompletableFuture<BigDecimal>> futures = new LinkedHashMap<>();
        symbols.forEach(s -> futures.computeIfAbsent(s,
            k -> CompletableFuture.supplyAsync(() -> fetchPrice(k), executor)));

        Map<String, BigDecimal> prices = new HashMap<>();
        futures.forEach((symbol, future) -> {
            BigDecimal price = future.join();
            if (price != null) prices.put(symbol, price);
        });
        log.info("Fetched {} of {} prices", prices.size(), futures.size());
        return prices;
    }

    private BigDecimal fetchPrice(String symbol) {
        try {
            JsonNode root = fetchYahooData(symbol, "range=1d&interval=1d");
            return root == null ? null
                : toBigDecimal(root.path("chart").path("result").get(0).path("meta"), "regularMarketPrice");
        } catch (Exception e) {
            log.warn("Price lookup failed for {}: {}", symbol, e.toString());
            return null;
        }
    }

    /**
     * Daily closing prices from the given date until today, keyed by date. Yahoo adjusts them for splits
     * and bonus issues. Empty (never cached) if Yahoo has no data for the symbol.
     */
    @Cacheable(value = "priceHistory", key = "#symbol + ':' + #from", unless = "#result == null || #result.isEmpty()")
    public NavigableMap<LocalDate, BigDecimal> getDailyCloses(String symbol, LocalDate from) {
        NavigableMap<LocalDate, BigDecimal> closes = new TreeMap<>();
        try {
            JsonNode root = fetchYahooData(symbol, "interval=1d&period1="
                + from.atStartOfDay(ZoneOffset.UTC).toEpochSecond() + "&period2=" + Instant.now().getEpochSecond());
            if (root == null) return closes;
            JsonNode result = root.path("chart").path("result").get(0);
            JsonNode times = result.path("timestamp");
            JsonNode values = result.path("indicators").path("quote").path(0).path("close");
            ZoneOffset offset = ZoneOffset.ofTotalSeconds(result.path("meta").path("gmtoffset").asInt(0));
            for (int i = 0; i < times.size(); i++) {
                if (values.path(i).isNumber()) {
                    closes.put(Instant.ofEpochSecond(times.get(i).asLong()).atOffset(offset).toLocalDate(),
                        values.get(i).decimalValue().setScale(4, RoundingMode.HALF_UP));
                }
            }
        } catch (Exception e) {
            log.warn("Price history lookup failed for {}: {}", symbol, e.toString());
        }
        return closes;
    }

    /**
     * Get detailed stock information
     */
    public StockDetails getStockDetails(String symbol) {
        try {
            JsonNode root = fetchYahooData(symbol, "range=1d&interval=1d");
            if (root == null) return null;

            JsonNode result = root.path("chart").path("result").get(0);
            JsonNode meta = result.path("meta");

            BigDecimal regularMarketPrice = toBigDecimal(meta, "regularMarketPrice");
            BigDecimal previousClose = toBigDecimal(meta, "chartPreviousClose");
            BigDecimal dayHigh = toBigDecimal(meta, "regularMarketDayHigh");
            BigDecimal dayLow = toBigDecimal(meta, "regularMarketDayLow");
            BigDecimal open = toBigDecimal(meta, "regularMarketOpen"); // not always available
            Long volume = meta.has("regularMarketVolume") ? meta.path("regularMarketVolume").asLong() : 0L;
            BigDecimal fiftyTwoWeekHigh = toBigDecimal(meta, "fiftyTwoWeekHigh");
            BigDecimal fiftyTwoWeekLow = toBigDecimal(meta, "fiftyTwoWeekLow");

            BigDecimal change = BigDecimal.ZERO;
            BigDecimal changePercent = BigDecimal.ZERO;
            if (regularMarketPrice != null && previousClose != null && previousClose.compareTo(BigDecimal.ZERO) > 0) {
                change = regularMarketPrice.subtract(previousClose).setScale(2, RoundingMode.HALF_UP);
                changePercent = change.multiply(new BigDecimal(100))
                        .divide(previousClose, 2, RoundingMode.HALF_UP);
            }

            String name = meta.has("longName") ? meta.path("longName").asText()
                    : meta.has("shortName") ? meta.path("shortName").asText() : symbol;

            return new StockDetails(
                    symbol, name, regularMarketPrice, previousClose, open,
                    dayHigh, dayLow, change, changePercent, volume,
                    fiftyTwoWeekHigh, fiftyTwoWeekLow
            );
        } catch (Exception e) {
            log.error("Error fetching stock details for {}: {}", symbol, e.getMessage());
            return null;
        }
    }

    /**
     * Convert Indian stock symbol to Yahoo Finance format
     */
    public String toYahooSymbol(String symbol, String exchange) {
        if (symbol == null || symbol.isEmpty()) {
            return symbol;
        }
        if (symbol.contains(".NS") || symbol.contains(".BO")) {
            return symbol;
        }
        if ("BSE".equalsIgnoreCase(exchange)) {
            return symbol + ".BO";
        }
        return symbol + ".NS"; // Default to NSE
    }

    // ---- Internal helpers ----

    private JsonNode fetchYahooData(String symbol, String query) throws Exception {
        String url = String.format(YAHOO_CHART_URL, URLEncoder.encode(symbol, StandardCharsets.UTF_8)) + query;

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(TIMEOUT)
                .header("User-Agent", USER_AGENT)
                .GET()
                .build();

        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());

        if (response.statusCode() != 200) {
            log.warn("Yahoo API returned status {} for {}", response.statusCode(), symbol);
            return null;
        }

        JsonNode root = objectMapper.readTree(response.body());

        if (root.path("chart").path("result").isEmpty() || root.path("chart").path("result").get(0) == null) {
            log.warn("No data in Yahoo response for {}", symbol);
            return null;
        }

        return root;
    }

    private BigDecimal toBigDecimal(JsonNode node, String field) {
        if (node.has(field) && !node.path(field).isNull()) {
            return new BigDecimal(node.path(field).asText()).setScale(2, RoundingMode.HALF_UP);
        }
        return null;
    }

    /**
     * Stock details DTO
     */
    public record StockDetails(
        String symbol,
        String name,
        BigDecimal currentPrice,
        BigDecimal previousClose,
        BigDecimal open,
        BigDecimal dayHigh,
        BigDecimal dayLow,
        BigDecimal change,
        BigDecimal changePercent,
        Long volume,
        BigDecimal yearHigh,
        BigDecimal yearLow
    ) {}
}
