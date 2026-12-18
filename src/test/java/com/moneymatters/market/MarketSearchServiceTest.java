package com.moneymatters.market;

import com.moneymatters.market.dto.StockSearchResult;
import com.moneymatters.market.service.MarketSearchService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

/** Unit tests for Yahoo search parsing — uses a saved response, no network. */
@DisplayName("MarketSearchService parsing")
class MarketSearchServiceTest {

    private final MarketSearchService service = new MarketSearchService();
    private String sample;

    @BeforeEach
    void loadSample() throws Exception {
        try (InputStream in = getClass().getResourceAsStream("/market/yahoo-search-sample.json")) {
            assertNotNull(in, "sample JSON missing");
            sample = new String(in.readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    private StockSearchResult find(List<StockSearchResult> results, String tvSymbol) {
        return results.stream().filter(r -> r.tradingViewSymbol().equals(tvSymbol)).findFirst().orElse(null);
    }

    @Test
    @DisplayName("keeps only India/US stocks and ETFs, India first")
    void filtersAndOrders() {
        List<StockSearchResult> results = service.parseResults(sample, 20);

        assertEquals(List.of(
                "BSE:HDFCBANK", "BSE:M_M", "BSE:BAJAJ_AUTO", "BSE:HDFCGOLD",
                "NYSE:HDB", "NASDAQ:AAPL", "AMEX:SPY"
        ), results.stream().map(StockSearchResult::tradingViewSymbol).toList());

        assertTrue(results.stream().noneMatch(r -> r.yahooSymbol().startsWith("^")), "indices dropped");
        assertTrue(results.stream().noneMatch(r -> r.yahooSymbol().endsWith("=F")), "futures dropped");
        assertTrue(results.stream().noneMatch(r -> r.yahooSymbol().endsWith(".TO")), "non India/US dropped");
    }

    @Test
    @DisplayName("NSE + BSE listings collapse into one hit that keeps the NSE Yahoo symbol")
    void dedupesIndianListingsPreferringNse() {
        List<StockSearchResult> results = service.parseResults(sample, 20);

        assertEquals(1, results.stream().filter(r -> r.tradingViewSymbol().equals("BSE:HDFCBANK")).count());
        StockSearchResult hdfc = find(results, "BSE:HDFCBANK");
        assertEquals("HDFCBANK.NS", hdfc.yahooSymbol());
        assertEquals("NSE", hdfc.exchange());
        assertEquals("India", hdfc.market());
        assertEquals("Stock", hdfc.type());
    }

    @Test
    @DisplayName("& and - become _ in TradingView symbols; Yahoo symbol is unchanged")
    void mapsSpecialCharacters() {
        List<StockSearchResult> results = service.parseResults(sample, 20);

        assertEquals("M&M.NS", find(results, "BSE:M_M").yahooSymbol());
        assertEquals("BAJAJ-AUTO.NS", find(results, "BSE:BAJAJ_AUTO").yahooSymbol());
    }

    @Test
    @DisplayName("numeric BSE scrip codes are skipped")
    void skipsNumericBseCodes() {
        assertNull(find(service.parseResults(sample, 20), "BSE:500325"));
    }

    @Test
    @DisplayName("US exchanges, ETF type and trimmed names")
    void mapsUsListings() {
        List<StockSearchResult> results = service.parseResults(sample, 20);

        StockSearchResult apple = find(results, "NASDAQ:AAPL");
        assertEquals("Apple Inc.", apple.name());
        assertEquals("US", apple.market());

        StockSearchResult spy = find(results, "AMEX:SPY");
        assertEquals("ETF", spy.type());
        assertEquals("NYSE Arca", spy.exchange());

        assertEquals("Bajaj Auto Limited", find(results, "BSE:BAJAJ_AUTO").name(), "falls back to longname");
    }

    @Test
    @DisplayName("limit is applied after filtering")
    void appliesLimit() {
        List<StockSearchResult> results = service.parseResults(sample, 3);
        assertEquals(3, results.size());
        assertEquals("BSE:HDFCBANK", results.get(0).tradingViewSymbol());
    }

    @Test
    @DisplayName("resolve: exact TradingView match; '_' retried as '&' and '-'; NSE: treated as BSE")
    void resolvesSymbols() {
        MarketSearchService spy = org.mockito.Mockito.spy(service);
        List<StockSearchResult> parsed = service.parseResults(sample, 20);
        // every query returns nothing (and never hits the network) unless stubbed below
        org.mockito.Mockito.doReturn(List.of()).when(spy)
                .search(org.mockito.ArgumentMatchers.anyString(), org.mockito.ArgumentMatchers.anyInt());
        org.mockito.Mockito.doReturn(parsed).when(spy).search("M&M.NS", 20);   // Yahoo only matches M&M with the suffix
        org.mockito.Mockito.doReturn(parsed).when(spy).search("HDFCBANK", 20); // falls through .NS to the bare ticker
        org.mockito.Mockito.doReturn(parsed).when(spy).search("AAPL", 20);

        assertEquals("M&M.NS", spy.resolve("BSE:M_M").orElseThrow().yahooSymbol());
        assertEquals("HDFCBANK.NS", spy.resolve("nse:hdfcbank").orElseThrow().yahooSymbol());
        assertEquals("NASDAQ:AAPL", spy.resolve("AAPL").orElseThrow().tradingViewSymbol(), "bare ticker");
        assertTrue(spy.resolve("NYSE:AAPL").isEmpty(), "wrong exchange prefix is not a match");
        assertTrue(spy.resolve("BSE:NOPE").isEmpty());
        assertTrue(spy.resolve("not a symbol!").isEmpty());
    }

    @Test
    @DisplayName("normalizeSymbol")
    void normalizesSymbols() {
        assertEquals("BSE:TCS", MarketSearchService.normalizeSymbol(" nse:tcs "));
        assertEquals("NASDAQ:AAPL", MarketSearchService.normalizeSymbol("nasdaq:aapl"));
        assertEquals("M&M.NS", MarketSearchService.normalizeSymbol("m&m.ns"));
        assertNull(MarketSearchService.normalizeSymbol(""));
        assertNull(MarketSearchService.normalizeSymbol(null));
        assertNull(MarketSearchService.normalizeSymbol("LSE:VOD"));
        assertNull(MarketSearchService.normalizeSymbol("<script>"));
    }

    @Test
    @DisplayName("empty or malformed responses")
    void handlesEdgeCases() {
        assertTrue(service.parseResults("{\"quotes\":[]}", 10).isEmpty());
        assertTrue(service.parseResults("{}", 10).isEmpty());
        assertThrows(MarketSearchService.MarketSearchException.class, () -> service.parseResults("not json", 10));
    }
}
