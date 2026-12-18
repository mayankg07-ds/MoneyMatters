package com.moneymatters.watchlist;

import com.moneymatters.market.dto.StockSearchResult;
import com.moneymatters.market.service.MarketSearchService;
import com.moneymatters.portfolio.service.StockPriceService;
import com.moneymatters.watchlist.repository.WatchlistRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** End-to-end through MockMvc + the real JPA repository; Yahoo lookups are mocked. */
@SpringBootTest
@AutoConfigureMockMvc
@DisplayName("/v1/watchlist")
class WatchlistControllerTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private WatchlistRepository repository;

    @MockBean private MarketSearchService marketSearchService;
    @MockBean private StockPriceService stockPriceService;

    private static JwtRequestPostProcessor user(String id) {
        return jwt().jwt(j -> j.subject(id).claim("email", id + "@example.com"));
    }

    private static String body(String symbol) {
        return "{\"symbol\":\"" + symbol + "\"}";
    }

    @BeforeEach
    void setUp() {
        repository.deleteAll();
        when(marketSearchService.resolve("BSE:TCS")).thenReturn(Optional.of(
                new StockSearchResult("TATA CONSULTANCY SERV LT", "BSE:TCS", "TCS.NS", "NSE", "India", "Stock")));
        when(marketSearchService.resolve("NASDAQ:AAPL")).thenReturn(Optional.of(
                new StockSearchResult("Apple Inc.", "NASDAQ:AAPL", "AAPL", "NASDAQ", "US", "Stock")));
        when(marketSearchService.resolve("BSE:NOPE")).thenReturn(Optional.empty());
        when(stockPriceService.getStockDetails(anyString())).thenReturn(new StockPriceService.StockDetails(
                "X", "X", new BigDecimal("100.00"), new BigDecimal("98.00"), null, null, null,
                new BigDecimal("2.00"), new BigDecimal("2.04"), 0L, null, null));
    }

    @Test
    @DisplayName("401 without a JWT on every route")
    void requiresAuth() throws Exception {
        mockMvc.perform(get("/v1/watchlist")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/v1/watchlist").contentType(MediaType.APPLICATION_JSON).content(body("BSE:TCS")))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(delete("/v1/watchlist").param("symbol", "BSE:TCS")).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("add → 201, add again → 200, list shows it once with a quote, remove empties it")
    void addListRemove() throws Exception {
        mockMvc.perform(post("/v1/watchlist").with(user("alice")).contentType(MediaType.APPLICATION_JSON).content(body("NSE:TCS")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.symbol").value("BSE:TCS"))
                .andExpect(jsonPath("$.data.yahooSymbol").value("TCS.NS"))
                .andExpect(jsonPath("$.data.currency").value("INR"));

        mockMvc.perform(post("/v1/watchlist").with(user("alice")).contentType(MediaType.APPLICATION_JSON).content(body("BSE:TCS")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Already in watchlist"));

        mockMvc.perform(get("/v1/watchlist").with(user("alice")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].name").value("TATA CONSULTANCY SERV LT"))
                .andExpect(jsonPath("$.data[0].price").value(100.00))
                .andExpect(jsonPath("$.data[0].changePercent").value(2.04));

        mockMvc.perform(delete("/v1/watchlist").param("symbol", "BSE:TCS").with(user("alice")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.removed").value(true));
        mockMvc.perform(delete("/v1/watchlist").param("symbol", "BSE:TCS").with(user("alice")))
                .andExpect(jsonPath("$.data.removed").value(false));

        mockMvc.perform(get("/v1/watchlist").param("quotes", "false").with(user("alice")))
                .andExpect(jsonPath("$.data.length()").value(0));
    }

    @Test
    @DisplayName("users only see and remove their own items")
    void isolatesUsers() throws Exception {
        mockMvc.perform(post("/v1/watchlist").with(user("alice")).contentType(MediaType.APPLICATION_JSON).content(body("BSE:TCS")))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/v1/watchlist").with(user("bob")).contentType(MediaType.APPLICATION_JSON).content(body("NASDAQ:AAPL")))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/v1/watchlist").param("quotes", "false").with(user("bob")))
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].symbol").value("NASDAQ:AAPL"));

        // bob can't delete alice's TCS
        mockMvc.perform(delete("/v1/watchlist").param("symbol", "BSE:TCS").with(user("bob")))
                .andExpect(jsonPath("$.data.removed").value(false));
        mockMvc.perform(get("/v1/watchlist").param("quotes", "false").with(user("alice")))
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].symbol").value("BSE:TCS"));
    }

    @Test
    @DisplayName("400 for blank, malformed or unknown symbols")
    void rejectsBadInput() throws Exception {
        mockMvc.perform(post("/v1/watchlist").with(user("alice")).contentType(MediaType.APPLICATION_JSON).content(body("")))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/v1/watchlist").with(user("alice")).contentType(MediaType.APPLICATION_JSON).content(body("drop table;")))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/v1/watchlist").with(user("alice")).contentType(MediaType.APPLICATION_JSON).content(body("BSE:NOPE")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));
        mockMvc.perform(delete("/v1/watchlist").with(user("alice")))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("503 when the symbol lookup service is down")
    void lookupDown() throws Exception {
        when(marketSearchService.resolve("BSE:INFY"))
                .thenThrow(new MarketSearchService.MarketSearchException("down"));

        mockMvc.perform(post("/v1/watchlist").with(user("alice")).contentType(MediaType.APPLICATION_JSON).content(body("BSE:INFY")))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.success").value(false));
    }
}
