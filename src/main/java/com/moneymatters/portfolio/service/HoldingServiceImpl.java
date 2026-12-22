package com.moneymatters.portfolio.service;

import com.moneymatters.common.exception.ConflictException;
import com.moneymatters.common.exception.NotFoundException;
import com.moneymatters.portfolio.dto.HoldingRequest;
import com.moneymatters.portfolio.dto.HoldingResponse;
import com.moneymatters.portfolio.dto.PortfolioSummaryResponse;
import com.moneymatters.portfolio.entity.Holding;
import com.moneymatters.portfolio.entity.Transaction;
import com.moneymatters.portfolio.entity.Transaction.TransactionType;
import com.moneymatters.portfolio.repository.HoldingRepository;
import com.moneymatters.portfolio.repository.TransactionRepository;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class HoldingServiceImpl implements HoldingService {

    private static final Logger log = LoggerFactory.getLogger(HoldingServiceImpl.class);

    private final HoldingRepository holdingRepository;
    private final StockPriceService stockPriceService;
    private final TransactionRepository transactionRepository;
    private final PortfolioAnalyticsService portfolioAnalyticsService;
    private final PortfolioLedgerService ledgerService;

    @Override
    @Transactional
    public HoldingResponse createHolding(String clerkUserId, HoldingRequest request) {
        String symbol = TransactionServiceImpl.normalizeSymbol(request.getAssetSymbol());
        if (holdingRepository.findByClerkUserIdAndAssetSymbol(clerkUserId, symbol)
                .filter(Holding::isActive).isPresent()) {
            throw new ConflictException("You already hold " + symbol + ". Record a BUY transaction to add more.");
        }

        // A holding is just the result of its transactions, so creating one means recording the first BUY
        BigDecimal total = request.getQuantity().multiply(request.getAvgBuyPrice()).setScale(2, RoundingMode.HALF_UP);
        ledgerService.record(Transaction.builder()
            .clerkUserId(clerkUserId)
            .transactionType(TransactionType.BUY)
            .assetType(request.getAssetType())
            .assetName(request.getAssetName().trim())
            .assetSymbol(symbol)
            .quantity(request.getQuantity())
            .pricePerUnit(request.getAvgBuyPrice())
            .totalAmount(total)
            .charges(BigDecimal.ZERO)
            .netAmount(total)
            .transactionDate(request.getPurchaseDate() != null ? request.getPurchaseDate() : LocalDate.now())
            .notes("Initial holding creation")
            .build(), request.getExchange());

        return HoldingResponse.fromEntity(holdingRepository
            .findByClerkUserIdAndAssetSymbol(clerkUserId, symbol).orElseThrow());
    }

    @Override
    @Transactional
    public HoldingResponse updateHolding(String clerkUserId, Long id, HoldingRequest request) {
        Holding holding = findOwned(clerkUserId, id);
        List<Transaction> ledger = transactionRepository
            .findByClerkUserIdAndAssetSymbol(clerkUserId, holding.getAssetSymbol());

        LocalDate purchaseDate = request.getPurchaseDate() != null
            ? request.getPurchaseDate() : holding.getPurchaseDate();
        boolean positionChanged = holding.getQuantity().compareTo(request.getQuantity()) != 0
            || holding.getAvgBuyPrice().compareTo(request.getAvgBuyPrice()) != 0
            || !purchaseDate.equals(holding.getPurchaseDate());
        if (positionChanged) {
            correctOpeningBuy(ledger, request, purchaseDate);
        }

        String symbol = TransactionServiceImpl.normalizeSymbol(request.getAssetSymbol());
        boolean listingChanged = !symbol.equals(holding.getAssetSymbol())
            || !request.getExchange().equals(holding.getExchange());
        if (!symbol.equals(holding.getAssetSymbol())
                && (holdingRepository.existsByClerkUserIdAndAssetSymbol(clerkUserId, symbol)
                    || !transactionRepository.findByClerkUserIdAndAssetSymbol(clerkUserId, symbol).isEmpty())) {
            throw new ConflictException("You already have transactions for " + symbol);
        }

        ledger.forEach(t -> {
            t.setAssetSymbol(symbol);
            t.setAssetName(request.getAssetName().trim());
            t.setAssetType(request.getAssetType());
        });
        holding.setAssetSymbol(symbol);
        holding.setAssetName(request.getAssetName().trim());
        holding.setAssetType(request.getAssetType());
        holding.setExchange(request.getExchange());
        if (listingChanged) {
            holding.setCurrentPrice(null); // a different listing: look its price up again
        }
        ledgerService.rebuild(holding);
        return HoldingResponse.fromEntity(holding);
    }

    /**
     * Quantity, price and date can be typed over only while one BUY defines them. With more history
     * there is no single right way to spread the change, so the user must edit the transactions.
     */
    private void correctOpeningBuy(List<Transaction> ledger, HoldingRequest request, LocalDate purchaseDate) {
        List<Transaction> trades = ledger.stream()
            .filter(t -> t.getTransactionType() != TransactionType.DIVIDEND).toList();
        if (trades.size() != 1) {
            throw new ConflictException("Quantity, price and date come from this holding's " + trades.size()
                + " transactions. Add or delete a transaction to change them.");
        }
        Transaction buy = trades.get(0);
        BigDecimal total = request.getQuantity().multiply(request.getAvgBuyPrice()).setScale(2, RoundingMode.HALF_UP);
        buy.setQuantity(request.getQuantity());
        buy.setPricePerUnit(request.getAvgBuyPrice());
        buy.setTotalAmount(total);
        buy.setNetAmount(buy.getCharges() != null ? total.add(buy.getCharges()) : total);
        buy.setTransactionDate(purchaseDate);
    }

    @Override
    @Transactional
    public void deleteHolding(String clerkUserId, Long id) {
        Holding holding = findOwned(clerkUserId, id);
        transactionRepository.deleteAll(transactionRepository
            .findByClerkUserIdAndAssetSymbol(clerkUserId, holding.getAssetSymbol()));
        holdingRepository.delete(holding);
        portfolioAnalyticsService.clearAnalyticsCache(clerkUserId);
        log.info("Deleted holding {} and its transactions", id);
    }

    @Override
    @Transactional(readOnly = true)
    public HoldingResponse getHoldingById(String clerkUserId, Long id) {
        return HoldingResponse.fromEntity(findOwned(clerkUserId, id));
    }

    @Override
    @Transactional(readOnly = true)
    public List<HoldingResponse> getAllHoldingsForUser(String clerkUserId) {
        return holdingRepository.findActiveHoldingsByClerkUserId(clerkUserId).stream()
            .map(HoldingResponse::fromEntity)
            .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public PortfolioSummaryResponse getPortfolioSummary(String clerkUserId) {
        log.info("Generating portfolio summary for user: {}", clerkUserId);

        List<Holding> holdings = holdingRepository.findActiveHoldingsByClerkUserId(clerkUserId);

        if (holdings.isEmpty()) {
            return new PortfolioSummaryResponse(
                clerkUserId,
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                0,
                new ArrayList<>(),
                new ArrayList<>()
            );
        }

        BigDecimal totalInvested = holdings.stream()
            .map(Holding::getTotalInvested)
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal totalCurrentValue = holdings.stream()
            .map(Holding::getCurrentValue)
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal totalUnrealizedGain = totalCurrentValue.subtract(totalInvested);

        BigDecimal totalUnrealizedGainPercent = BigDecimal.ZERO;
        if (totalInvested.compareTo(BigDecimal.ZERO) > 0) {
            totalUnrealizedGainPercent = totalUnrealizedGain
                .multiply(new BigDecimal(100))
                .divide(totalInvested, 4, RoundingMode.HALF_UP);
        }

        Map<Holding.AssetType, List<Holding>> holdingsByType = holdings.stream()
            .collect(Collectors.groupingBy(Holding::getAssetType));

        List<PortfolioSummaryResponse.AssetTypeBreakdown> assetTypeBreakdown = new ArrayList<>();

        for (Map.Entry<Holding.AssetType, List<Holding>> entry : holdingsByType.entrySet()) {
            Holding.AssetType assetType = entry.getKey();
            List<Holding> typeHoldings = entry.getValue();

            BigDecimal typeInvested = typeHoldings.stream()
                .map(Holding::getTotalInvested)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

            BigDecimal typeCurrentValue = typeHoldings.stream()
                .map(Holding::getCurrentValue)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

            BigDecimal allocation = BigDecimal.ZERO;
            if (totalCurrentValue.compareTo(BigDecimal.ZERO) > 0) {
                allocation = typeCurrentValue
                    .multiply(new BigDecimal(100))
                    .divide(totalCurrentValue, 2, RoundingMode.HALF_UP);
            }

            assetTypeBreakdown.add(new PortfolioSummaryResponse.AssetTypeBreakdown(
                assetType.name(),
                typeInvested,
                typeCurrentValue,
                allocation,
                typeHoldings.size()
            ));
        }

        List<HoldingResponse> holdingResponses = holdings.stream()
            .map(HoldingResponse::fromEntity)
            .collect(Collectors.toList());

        return new PortfolioSummaryResponse(
            clerkUserId,
            totalInvested,
            totalCurrentValue,
            totalUnrealizedGain,
            totalUnrealizedGainPercent,
            holdings.size(),
            holdingResponses,
            assetTypeBreakdown
        );
    }

    @Override
    @Transactional
    public void refreshHoldingPrice(String clerkUserId, Long holdingId) {
        refreshPrices(clerkUserId, List.of(findOwned(clerkUserId, holdingId)));
    }

    @Override
    @Transactional
    public void refreshAllHoldingPrices(String clerkUserId) {
        refreshPrices(clerkUserId, holdingRepository.findActiveHoldingsByClerkUserId(clerkUserId));
    }

    private void refreshPrices(String clerkUserId, List<Holding> holdings) {
        if (holdings.isEmpty()) return;
        // Always a live lookup: the user pressed "refresh", so the 5-minute price cache must not answer
        Map<String, BigDecimal> prices = stockPriceService.fetchLivePrices(
            holdings.stream().map(this::yahooSymbol).distinct().toList());
        int updated = 0;
        for (Holding holding : holdings) {
            BigDecimal price = prices.get(yahooSymbol(holding));
            if (price != null) {
                holding.applyPrice(price);
                updated++;
            }
        }
        holdingRepository.saveAll(holdings);
        portfolioAnalyticsService.clearAnalyticsAfterPriceChange(clerkUserId);
        log.info("Refreshed {} of {} holding prices", updated, holdings.size());
    }

    private String yahooSymbol(Holding holding) {
        return stockPriceService.toYahooSymbol(holding.getAssetSymbol(), holding.getExchange());
    }

    private Holding findOwned(String clerkUserId, Long id) {
        return holdingRepository.findByIdAndClerkUserId(id, clerkUserId)
            .orElseThrow(() -> new NotFoundException("Holding not found: " + id));
    }
}
