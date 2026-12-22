package com.moneymatters.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.moneymatters.ai.exception.AiUnavailableException;
import com.moneymatters.ai.service.NemotronService;
import com.moneymatters.portfolio.service.StockPriceService;
import com.moneymatters.user.UserRepository;
import com.moneymatters.user.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.cache.CacheManager;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** One test per bug recorded in docs/FIXES_AND_LEARNINGS.md. No network: prices and the AI are stubbed. */
@SpringBootTest
@AutoConfigureMockMvc
class RegressionTest {

    @Autowired private MockMvc mvc;
    @Autowired private ObjectMapper json;
    @Autowired private UserService userService;
    @Autowired private UserRepository userRepository;
    @Autowired private CacheManager cacheManager;
    @SpyBean private StockPriceService prices;
    @MockBean private NemotronService ai;

    private final String user = "user-" + UUID.randomUUID();

    @BeforeEach
    void stubPrices() {
        cacheManager.getCacheNames().forEach(name -> cacheManager.getCache(name).clear());
        doReturn(new BigDecimal("150.00")).when(prices).getCurrentPrice(anyString());
        doReturn(Map.of("ACME.NS", new BigDecimal("180.00"))).when(prices).fetchLivePrices(anyList());
        doReturn(new TreeMap<>()).when(prices).getDailyCloses(anyString(), any());
    }

    // ---------- security ----------

    @Test
    void onlyHealthIsPublicOnActuator() throws Exception {
        mvc.perform(request(HttpMethod.GET, "/actuator/health")).andExpect(status().isOk());
        for (String path : List.of("env", "heapdump", "beans", "loggers")) {
            mvc.perform(request(HttpMethod.GET, "/actuator/" + path)).andExpect(status().isUnauthorized());
            call(HttpMethod.GET, "/actuator/" + path, null).andExpect(status().isNotFound());
        }
        call(HttpMethod.POST, "/actuator/shutdown", null).andExpect(status().isNotFound());
    }

    @Test
    void anotherUsersDataLooksLikeItDoesNotExist() throws Exception {
        trade("BUY", "10", "100", "2024-01-01").andExpect(status().isCreated());
        long holding = holdings().get(0).get("id").asLong();
        long txn = transactions().get(0).get("id").asLong();

        String intruder = "intruder-" + UUID.randomUUID();
        String h = "/v1/portfolio/holdings/" + holding;
        callAs(intruder, HttpMethod.GET, h, null).andExpect(status().isNotFound());
        callAs(intruder, HttpMethod.PUT, h, holdingBody("1", "1")).andExpect(status().isNotFound());
        callAs(intruder, HttpMethod.DELETE, h, null).andExpect(status().isNotFound());
        callAs(intruder, HttpMethod.POST, h + "/refresh-price", null).andExpect(status().isNotFound());
        callAs(intruder, HttpMethod.POST, "/v1/portfolio/prices/update/holding/" + holding, null)
            .andExpect(status().isNotFound());
        callAs(intruder, HttpMethod.DELETE, "/v1/portfolio/transactions/" + txn, null)
            .andExpect(status().isNotFound());

        assertEquals(1, holdings().size());
        assertEquals(1, transactions().size());
    }

    // ---------- ledger ----------

    @Test
    void firstBuyIsSavedOnceAndLinkedToItsHolding() throws Exception {
        tradeWithCharges("BUY", "10", "100", "50", "2024-01-01").andExpect(status().isCreated());

        assertEquals(1, transactions().size());
        JsonNode holding = holdings().get(0);
        assertEquals(holding.get("id").asLong(), transactions().get(0).get("holdingId").asLong());
        assertEquals(1050.0, holding.get("totalInvested").asDouble()); // charges count from the first BUY
        assertEquals(1500.0, holding.get("currentValue").asDouble());
    }

    @Test
    void sellReportsItsGainAndAnalyticsAddItUp() throws Exception {
        trade("BUY", "10", "100", "2024-01-01");
        tradeWithCharges("SELL", "4", "200", "10", "2024-06-01")
            .andExpect(jsonPath("$.data.netAmount").value(790.0))
            .andExpect(jsonPath("$.data.realizedGain").value(390.0));

        call(HttpMethod.GET, "/v1/portfolio/analytics/user", null)
            .andExpect(jsonPath("$.data.realizedGain").value(390.0))
            .andExpect(jsonPath("$.data.unrealizedGain").value(300.0))
            .andExpect(jsonPath("$.data.totalGainPercent").value(69.0))
            .andExpect(jsonPath("$.data.topGainers.length()").value(1))
            .andExpect(jsonPath("$.data.topLosers.length()").value(0));
    }

    @Test
    void bonusNeedsNoPriceAndBonusUnitsCanBeSold() throws Exception {
        trade("BUY", "10", "100", "2024-01-01");
        trade("BONUS", "10", "0", "2024-02-01").andExpect(status().isCreated());
        trade("SELL", "15", "60", "2024-03-01").andExpect(status().isCreated());
        assertEquals(5.0, holdings().get(0).get("quantity").asDouble());
        trade("BUY", "1", "0", "2024-01-01").andExpect(status().isBadRequest());
    }

    @Test
    void deletingATransactionReversesIt() throws Exception {
        trade("BUY", "10", "100", "2024-01-01");
        trade("SELL", "4", "200", "2024-06-01");
        long sell = transactions().get(0).get("id").asLong(); // newest first
        long buy = transactions().get(1).get("id").asLong();

        call(HttpMethod.DELETE, "/v1/portfolio/transactions/" + buy, null).andExpect(status().isConflict());
        call(HttpMethod.DELETE, "/v1/portfolio/transactions/" + sell, null).andExpect(status().isOk());
        assertEquals(10.0, holdings().get(0).get("quantity").asDouble());
        assertEquals(1000.0, holdings().get(0).get("totalInvested").asDouble());
        call(HttpMethod.GET, "/v1/portfolio/analytics/user", null)
            .andExpect(jsonPath("$.data.realizedGain").value(0));

        call(HttpMethod.DELETE, "/v1/portfolio/transactions/" + buy, null).andExpect(status().isOk());
        assertEquals(0, holdings().size());
    }

    @Test
    void soldOutHoldingDisappearsAndComesBackOnRebuy() throws Exception {
        trade("BUY", "10", "100", "2024-01-01");
        trade("SELL", "10", "120", "2024-02-01");
        assertEquals(0, holdings().size());
        call(HttpMethod.POST, "/v1/portfolio/holdings", holdingBody("5", "130")).andExpect(status().isCreated());
        assertEquals(5.0, holdings().get(0).get("quantity").asDouble());
        assertEquals(130.0, holdings().get(0).get("avgBuyPrice").asDouble());
    }

    @Test
    void editingAHoldingCorrectsItsOnlyBuyButNotALongerHistory() throws Exception {
        call(HttpMethod.POST, "/v1/portfolio/holdings", holdingBody("10", "100")).andExpect(status().isCreated());
        String path = "/v1/portfolio/holdings/" + holdings().get(0).get("id").asLong();

        call(HttpMethod.PUT, path, holdingBody("12", "90")).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.totalInvested").value(1080.0));
        assertEquals(12.0, transactions().get(0).get("quantity").asDouble());

        trade("BUY", "1", "100", "2024-02-01");
        call(HttpMethod.PUT, path, holdingBody("50", "90")).andExpect(status().isConflict());
    }

    @Test
    void deletingAHoldingDeletesItsTransactions() throws Exception {
        trade("BUY", "10", "100", "2024-01-01");
        call(HttpMethod.DELETE, "/v1/portfolio/holdings/" + holdings().get(0).get("id").asLong(), null)
            .andExpect(status().isOk());
        assertEquals(0, transactions().size());
    }

    @Test
    void dateRangeCountsOnlyWhatHappenedInside() throws Exception {
        doReturn(new TreeMap<>(Map.of(
            LocalDate.of(2024, 1, 1), new BigDecimal("100"),
            LocalDate.of(2024, 5, 31), new BigDecimal("150"),
            LocalDate.of(2024, 12, 31), new BigDecimal("180")))).when(prices).getDailyCloses(anyString(), any());
        trade("BUY", "10", "100", "2024-01-01");
        trade("SELL", "4", "160", "2024-07-01");

        call(HttpMethod.GET, "/v1/portfolio/analytics/user/date-range?startDate=2024-06-01&endDate=2024-12-31", null)
            .andExpect(jsonPath("$.data.totalInvested").value(1500.0)) // 10 x 150, the opening value
            .andExpect(jsonPath("$.data.currentValue").value(1080.0))  // 6 x 180
            .andExpect(jsonPath("$.data.totalGain").value(220.0))      // 1080 + 640 - 1500
            .andExpect(jsonPath("$.data.realizedGain").value(240.0));
        call(HttpMethod.GET, "/v1/portfolio/analytics/user/date-range?startDate=2024-12-31&endDate=2024-06-01", null)
            .andExpect(status().isBadRequest());
    }

    @Test
    void historyRestatesUnitsForLaterSplits() throws Exception {
        // Yahoo shows the pre-split 100 as 50 after a 1:2 split
        doReturn(new TreeMap<>(Map.of(LocalDate.of(2024, 1, 1), new BigDecimal("50"))))
            .when(prices).getDailyCloses(anyString(), any());
        trade("BUY", "10", "100", "2024-01-01");
        trade("SPLIT", "10", "0", "2024-06-01");

        call(HttpMethod.GET, "/v1/portfolio/analytics/user/history", null)
            .andExpect(jsonPath("$.data.points[0].value").value(1000.0))
            .andExpect(jsonPath("$.data.symbolsValuedAtCost.length()").value(0));
    }

    @Test
    void refreshAlwaysUsesLivePrices() throws Exception {
        trade("BUY", "10", "100", "2024-01-01");
        call(HttpMethod.POST, "/v1/portfolio/holdings/user/refresh-prices", null).andExpect(status().isOk());
        assertEquals(1800.0, holdings().get(0).get("currentValue").asDouble());
    }

    // ---------- users ----------

    @Test
    void parallelFirstRequestsCreateOneUser() throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(8);
        try {
            for (int round = 0; round < 10; round++) {
                String id = "race-" + UUID.randomUUID();
                List<Callable<Object>> calls = java.util.Collections.nCopies(8,
                    () -> userService.ensureUserExists(id, null));
                for (Future<Object> f : pool.invokeAll(calls)) f.get(); // throws if any insert collided
                userService.ensureUserExists(id, "late@example.com");
                assertEquals("late@example.com", userRepository.findById(id).orElseThrow().getEmail());
            }
        } finally {
            pool.shutdownNow();
        }
    }

    // ---------- errors ----------

    @Test
    void clientMistakesAre4xxWithAUsefulMessage() throws Exception {
        trade("SIP", "1", "1", "2024-01-01").andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value(
                "Invalid value for 'transactionType'. Allowed: BUY, SELL, DIVIDEND, BONUS, SPLIT"));
        trade("SELL", "1", "1", "2024-01-01").andExpect(status().isBadRequest());
        trade("BUY", "1", "1", LocalDate.now().plusDays(2).toString()).andExpect(status().isBadRequest());
        call(HttpMethod.GET, "/v1/portfolio/holdings/abc", null).andExpect(status().isBadRequest());
        call(HttpMethod.GET, "/v1/portfolio/analytics/user/date-range", null).andExpect(status().isBadRequest());
        call(HttpMethod.GET, "/v1/nope", null).andExpect(status().isNotFound());
        call(HttpMethod.DELETE, "/v1/portfolio/analytics/user", null).andExpect(status().isMethodNotAllowed());
        call(HttpMethod.POST, "/v1/portfolio/holdings", holdingBody("1", "1")).andExpect(status().isCreated());
        call(HttpMethod.POST, "/v1/portfolio/holdings", holdingBody("1", "1")).andExpect(status().isConflict());
    }

    @Test
    void unexpectedErrorsDoNotLeakDetails() throws Exception {
        when(ai.chat(any(), any())).thenThrow(new IllegalStateException("password=hunter2"));
        String body = call(HttpMethod.POST, "/v1/ai/followup", Map.of("question", "hi"))
            .andExpect(status().isInternalServerError()).andReturn().getResponse().getContentAsString();
        assertFalse(body.contains("hunter2"));
    }

    @Test
    void calculatorsRejectImpossibleInput() throws Exception {
        call(HttpMethod.POST, "/v1/calculators/loan/analyze", Map.of("principal", 100000,
            "annualInterestRatePercent", 9, "tenureMonths", 12, "prepayments", List.of(Map.of("amount", -5))))
            .andExpect(status().isBadRequest());
        call(HttpMethod.POST, "/v1/calculators/retirement/plan", Map.of("currentAge", 60, "retirementAge", 50,
            "lifeExpectancy", 80, "currentMonthlyExpense", 1000, "expectedInflationPercent", 6,
            "expectedReturnPreRetirementPercent", 10, "expectedReturnPostRetirementPercent", 7, "existingCorpus", 0))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.errors.retirementAgeValid").value("Retirement age must be greater than current age"));
        call(HttpMethod.POST, "/v1/calculators/asset-allocation/rebalance", Map.of(
            "currentHoldings", List.of(Map.of("assetName", "Equity", "currentValue", 100)),
            "targetAllocations", List.of(Map.of("assetName", "Equity", "targetPercentage", 60))))
            .andExpect(status().isBadRequest());
    }

    // ---------- AI ----------

    @Test
    void failedAiCallsAreErrorsAndCostNoQuota() throws Exception {
        when(ai.chat(any(), any())).thenThrow(new AiUnavailableException("down"));
        for (int i = 0; i < 12; i++) { // more than the hourly limit of 10
            call(HttpMethod.POST, "/v1/ai/followup", Map.of("question", "hi"))
                .andExpect(status().isServiceUnavailable()).andExpect(jsonPath("$.success").value(false));
        }
        call(HttpMethod.GET, "/v1/ai/quota", null).andExpect(jsonPath("$.data.remaining").value(10));
    }

    @Test
    void portfolioAnalysisIsReusedUntilThePortfolioChanges() throws Exception {
        String path = "/v1/ai/analyse-portfolio";
        call(HttpMethod.POST, path, null).andExpect(status().isBadRequest()); // empty portfolio

        trade("BUY", "10", "100", "2024-01-01");
        when(ai.chat(any(), any())).thenReturn("first");
        call(HttpMethod.POST, path, null).andExpect(jsonPath("$.data.explanation").value("first"));
        call(HttpMethod.POST, path, null).andExpect(jsonPath("$.data.remainingRequests").value(9)); // no second charge
        verify(ai, times(1)).chat(any(), any());

        trade("BUY", "5", "100", "2024-02-01");
        when(ai.chat(any(), any())).thenReturn("second");
        call(HttpMethod.POST, path, null).andExpect(jsonPath("$.data.explanation").value("second"));
    }

    // ---------- helpers ----------

    private ResultActions trade(String type, String qty, String price, String date) throws Exception {
        return tradeWithCharges(type, qty, price, "0", date);
    }

    private ResultActions tradeWithCharges(String type, String qty, String price, String charges, String date)
            throws Exception {
        return call(HttpMethod.POST, "/v1/portfolio/transactions", Map.of("transactionType", type,
            "assetType", "STOCK", "assetName", "Acme", "assetSymbol", "acme ", "exchange", "NSE",
            "quantity", qty, "pricePerUnit", price, "charges", charges, "transactionDate", date));
    }

    private static Map<String, Object> holdingBody(String qty, String price) {
        return Map.of("assetType", "STOCK", "assetName", "Acme", "assetSymbol", "ACME", "exchange", "NSE",
            "quantity", qty, "avgBuyPrice", price, "purchaseDate", "2024-01-01");
    }

    private JsonNode holdings() throws Exception {
        return data("/v1/portfolio/holdings/user");
    }

    private JsonNode transactions() throws Exception {
        return data("/v1/portfolio/transactions/user");
    }

    private JsonNode data(String path) throws Exception {
        return json.readTree(call(HttpMethod.GET, path, null).andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString()).get("data");
    }

    private ResultActions call(HttpMethod method, String path, Object body) throws Exception {
        return callAs(user, method, path, body);
    }

    private ResultActions callAs(String subject, HttpMethod method, String path, Object body) throws Exception {
        MockHttpServletRequestBuilder request = request(method, path).with(jwt().jwt(j -> j.subject(subject)));
        if (body != null) request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        return mvc.perform(request);
    }
}
