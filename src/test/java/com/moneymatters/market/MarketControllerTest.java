package com.moneymatters.market;

import com.moneymatters.market.dto.StockSearchResult;
import com.moneymatters.market.service.MarketSearchService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@DisplayName("GET /v1/market/search")
class MarketControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private MarketSearchService marketSearchService;

    @Test
    @DisplayName("401 without a JWT")
    void requiresAuth() throws Exception {
        mockMvc.perform(get("/v1/market/search").param("q", "hdfc"))
                .andExpect(status().isUnauthorized());
        verifyNoInteractions(marketSearchService);
    }

    @Test
    @DisplayName("200 with results for an authenticated user; query is trimmed")
    void returnsResults() throws Exception {
        when(marketSearchService.search("hdfc", 10)).thenReturn(List.of(
                new StockSearchResult("HDFC BANK LTD", "BSE:HDFCBANK", "HDFCBANK.NS", "NSE", "India", "Stock")));

        mockMvc.perform(get("/v1/market/search").param("q", "  hdfc ").with(jwt()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data[0].tradingViewSymbol").value("BSE:HDFCBANK"))
                .andExpect(jsonPath("$.data[0].yahooSymbol").value("HDFCBANK.NS"))
                .andExpect(jsonPath("$.data[0].market").value("India"));
    }

    @Test
    @DisplayName("400 for a blank or over-long query")
    void rejectsBadQuery() throws Exception {
        mockMvc.perform(get("/v1/market/search").param("q", "   ").with(jwt()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));
        mockMvc.perform(get("/v1/market/search").with(jwt()))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get("/v1/market/search").param("q", "x".repeat(51)).with(jwt()))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(marketSearchService);
    }

    @Test
    @DisplayName("limit is clamped to 1..20")
    void clampsLimit() throws Exception {
        when(marketSearchService.search(anyString(), anyInt())).thenReturn(List.of());

        mockMvc.perform(get("/v1/market/search").param("q", "tcs").param("limit", "500").with(jwt()))
                .andExpect(status().isOk());
        verify(marketSearchService).search("tcs", 20);
    }

    @Test
    @DisplayName("resolve: 200 found, 404 unknown, 400 invalid, 503 upstream down, 401 anonymous")
    void resolve() throws Exception {
        when(marketSearchService.resolve("BSE:M_M")).thenReturn(java.util.Optional.of(
                new StockSearchResult("MAHINDRA & MAHINDRA", "BSE:M_M", "M&M.NS", "NSE", "India", "Stock")));
        when(marketSearchService.resolve("BSE:NOPE")).thenReturn(java.util.Optional.empty());
        when(marketSearchService.resolve("BSE:DOWN")).thenThrow(new MarketSearchService.MarketSearchException("x"));

        mockMvc.perform(get("/v1/market/resolve").param("symbol", "BSE:M_M").with(jwt()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.yahooSymbol").value("M&M.NS"));
        mockMvc.perform(get("/v1/market/resolve").param("symbol", "BSE:NOPE").with(jwt()))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/v1/market/resolve").param("symbol", "<x>").with(jwt()))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get("/v1/market/resolve").param("symbol", "BSE:DOWN").with(jwt()))
                .andExpect(status().isServiceUnavailable());
        mockMvc.perform(get("/v1/market/resolve").param("symbol", "BSE:M_M"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("upstream failure → 200 with success=false and an empty list")
    void handlesUpstreamFailure() throws Exception {
        when(marketSearchService.search(anyString(), anyInt()))
                .thenThrow(new MarketSearchService.MarketSearchException("boom"));

        mockMvc.perform(get("/v1/market/search").param("q", "tcs").with(jwt()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.data").isEmpty());
    }
}
