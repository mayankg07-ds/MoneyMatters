package com.moneymatters.portfolio.service;

import com.moneymatters.portfolio.dto.HoldingRequest;
import com.moneymatters.portfolio.dto.HoldingResponse;
import com.moneymatters.portfolio.dto.PortfolioSummaryResponse;

import java.util.List;

/** Every method takes the caller's Clerk user id; a holding owned by anyone else is reported as not found. */
public interface HoldingService {

    HoldingResponse createHolding(String clerkUserId, HoldingRequest request);

    HoldingResponse updateHolding(String clerkUserId, Long id, HoldingRequest request);

    /** Deletes the holding together with its transactions. */
    void deleteHolding(String clerkUserId, Long id);

    HoldingResponse getHoldingById(String clerkUserId, Long id);

    List<HoldingResponse> getAllHoldingsForUser(String clerkUserId);

    PortfolioSummaryResponse getPortfolioSummary(String clerkUserId);

    void refreshHoldingPrice(String clerkUserId, Long holdingId);

    void refreshAllHoldingPrices(String clerkUserId);
}
