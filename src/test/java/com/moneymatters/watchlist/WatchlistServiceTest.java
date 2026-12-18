package com.moneymatters.watchlist;

import com.moneymatters.market.dto.StockSearchResult;
import com.moneymatters.market.service.MarketSearchService;
import com.moneymatters.portfolio.service.StockPriceService;
import com.moneymatters.watchlist.dto.WatchlistItemResponse;
import com.moneymatters.watchlist.entity.WatchlistItem;
import com.moneymatters.watchlist.repository.WatchlistRepository;
import com.moneymatters.watchlist.service.WatchlistService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("WatchlistService")
class WatchlistServiceTest {

    private static final String USER = "user-a";

    @Mock private WatchlistRepository repository;
    @Mock private MarketSearchService marketSearchService;
    @Mock private StockPriceService stockPriceService;

    private WatchlistService service;

    @BeforeEach
    void setUp() {
        service = new WatchlistService(repository, marketSearchService, stockPriceService);
    }

    @AfterEach
    void tearDown() throws Exception {
        var shutdown = WatchlistService.class.getDeclaredMethod("shutdown");
        shutdown.setAccessible(true);
        shutdown.invoke(service);
    }

    private static WatchlistItem item(long id, String tv, String yahoo, String market) {
        return WatchlistItem.builder().id(id).clerkUserId(USER).tradingViewSymbol(tv).yahooSymbol(yahoo)
                .name(tv).exchange("NSE").market(market).assetType("Stock").addedAt(LocalDateTime.now()).build();
    }

    @Test
    @DisplayName("add: resolves the symbol server-side and saves the resolved details")
    void addsResolvedSymbol() {
        when(repository.findByClerkUserIdAndTradingViewSymbol(USER, "BSE:M_M")).thenReturn(Optional.empty());
        when(marketSearchService.resolve("BSE:M_M")).thenReturn(Optional.of(
                new StockSearchResult("MAHINDRA & MAHINDRA", "BSE:M_M", "M&M.NS", "NSE", "India", "Stock")));
        when(repository.countByClerkUserId(USER)).thenReturn(0L);
        when(repository.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));

        WatchlistService.AddResult result = service.add(USER, " nse:m_m ");

        assertTrue(result.created());
        ArgumentCaptor<WatchlistItem> saved = ArgumentCaptor.forClass(WatchlistItem.class);
        verify(repository).saveAndFlush(saved.capture());
        assertEquals(USER, saved.getValue().getClerkUserId());
        assertEquals("BSE:M_M", saved.getValue().getTradingViewSymbol());
        assertEquals("M&M.NS", saved.getValue().getYahooSymbol());
        assertEquals("MAHINDRA & MAHINDRA", saved.getValue().getName());
        assertEquals("India", saved.getValue().getMarket());
        assertEquals("INR", result.item().currency());
    }

    @Test
    @DisplayName("add: an existing symbol is returned without a lookup or a save")
    void addIsIdempotent() {
        when(repository.findByClerkUserIdAndTradingViewSymbol(USER, "BSE:TCS"))
                .thenReturn(Optional.of(item(7, "BSE:TCS", "TCS.NS", "India")));

        WatchlistService.AddResult result = service.add(USER, "BSE:TCS");

        assertFalse(result.created());
        assertEquals(7L, result.item().id());
        verifyNoInteractions(marketSearchService);
        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    @DisplayName("add: a bare ticker that resolves to an already-saved symbol is not duplicated")
    void bareTickerDedupesAfterResolve() {
        when(repository.findByClerkUserIdAndTradingViewSymbol(USER, "AAPL")).thenReturn(Optional.empty());
        when(marketSearchService.resolve("AAPL")).thenReturn(Optional.of(
                new StockSearchResult("Apple Inc.", "NASDAQ:AAPL", "AAPL", "NASDAQ", "US", "Stock")));
        when(repository.findByClerkUserIdAndTradingViewSymbol(USER, "NASDAQ:AAPL"))
                .thenReturn(Optional.of(item(3, "NASDAQ:AAPL", "AAPL", "US")));

        assertFalse(service.add(USER, "aapl").created());
        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    @DisplayName("add: rejects when the watchlist is full")
    void enforcesLimit() {
        when(repository.findByClerkUserIdAndTradingViewSymbol(eq(USER), anyString())).thenReturn(Optional.empty());
        when(marketSearchService.resolve("BSE:TCS")).thenReturn(Optional.of(
                new StockSearchResult("TCS", "BSE:TCS", "TCS.NS", "NSE", "India", "Stock")));
        when(repository.countByClerkUserId(USER)).thenReturn((long) WatchlistService.MAX_ITEMS);

        assertThrows(WatchlistService.WatchlistFullException.class, () -> service.add(USER, "BSE:TCS"));
        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    @DisplayName("add: malformed and unknown symbols are rejected")
    void rejectsBadSymbols() {
        assertThrows(WatchlistService.InvalidSymbolException.class, () -> service.add(USER, "<script>"));
        assertThrows(WatchlistService.InvalidSymbolException.class, () -> service.add(USER, ""));

        when(repository.findByClerkUserIdAndTradingViewSymbol(USER, "BSE:NOPE")).thenReturn(Optional.empty());
        when(marketSearchService.resolve("BSE:NOPE")).thenReturn(Optional.empty());
        assertThrows(WatchlistService.InvalidSymbolException.class, () -> service.add(USER, "BSE:NOPE"));
    }

    @Test
    @DisplayName("list: quotes are attached; a failed quote leaves the price empty but keeps the item")
    void listsWithQuotes() {
        when(repository.findByClerkUserIdOrderByAddedAtDescIdDesc(USER)).thenReturn(List.of(
                item(1, "BSE:TCS", "TCS.NS", "India"),
                item(2, "NASDAQ:AAPL", "AAPL", "US"),
                item(3, "BSE:IRCTC", "IRCTC.NS", "India")));
        when(stockPriceService.getStockDetails("TCS.NS")).thenReturn(new StockPriceService.StockDetails(
                "TCS.NS", "TCS", new BigDecimal("2566.20"), new BigDecimal("2631.95"), null, null, null,
                new BigDecimal("-65.75"), new BigDecimal("-2.50"), 0L, null, null));
        when(stockPriceService.getStockDetails("AAPL")).thenReturn(null);
        when(stockPriceService.getStockDetails("IRCTC.NS")).thenThrow(new RuntimeException("boom"));

        List<WatchlistItemResponse> items = service.list(USER, true);

        assertEquals(List.of("BSE:TCS", "NASDAQ:AAPL", "BSE:IRCTC"), items.stream().map(WatchlistItemResponse::symbol).toList());
        assertEquals(new BigDecimal("2566.20"), items.get(0).price());
        assertEquals(new BigDecimal("-2.50"), items.get(0).changePercent());
        assertNull(items.get(1).price());
        assertEquals("USD", items.get(1).currency());
        assertNull(items.get(2).price());
    }

    @Test
    @DisplayName("list without quotes makes no price calls")
    void listsWithoutQuotes() {
        when(repository.findByClerkUserIdOrderByAddedAtDescIdDesc(USER)).thenReturn(List.of(item(1, "BSE:TCS", "TCS.NS", "India")));

        assertEquals(1, service.list(USER, false).size());
        verifyNoInteractions(stockPriceService);
    }

    @Test
    @DisplayName("remove: normalizes the symbol and reports whether anything was removed")
    void removes() {
        when(repository.deleteByClerkUserIdAndTradingViewSymbol(USER, "BSE:TCS")).thenReturn(1L, 0L);

        assertTrue(service.remove(USER, "nse:tcs"));
        assertFalse(service.remove(USER, "BSE:TCS"));
        assertThrows(WatchlistService.InvalidSymbolException.class, () -> service.remove(USER, "a b c !"));
    }
}
