package com.moneymatters.portfolio.util;

import com.moneymatters.common.exception.BusinessRuleException;
import com.moneymatters.portfolio.dto.FIFOCalculationResult.FIFOBatch;
import com.moneymatters.portfolio.entity.Transaction;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Deque;
import java.util.List;

/**
 * Works out a position by replaying every transaction of ONE symbol in date order.
 *
 * This is the single source of truth for quantity, cost and realised gain. Recording, backdating and
 * deleting a transaction all end in a replay, so the holding can never drift from its history.
 *
 * Rules:
 *  - BUY   adds a lot. Charges are part of the invested cost but not of the average price.
 *  - SELL  consumes the oldest lots first (FIFO). Gain is net of buy and sell charges.
 *  - BONUS adds a zero-cost lot; quantity is the number of units received.
 *  - SPLIT keeps lots and their total cost, and scales the units; quantity is the number of units added.
 *  - DIVIDEND does not change the position.
 */
public final class LedgerCalculator {

    private static final int SCALE = 10;
    private static final BigDecimal HUNDRED = new BigDecimal(100);

    /** Date order; same-day entries keep the order in which they were recorded (unsaved ones last). */
    public static final Comparator<Transaction> LEDGER_ORDER =
        Comparator.comparing(Transaction::getTransactionDate)
            .thenComparing(Transaction::getId, Comparator.nullsLast(Comparator.naturalOrder()));

    private LedgerCalculator() {}

    /** One SELL matched against the lots it consumed. */
    public record Disposal(Transaction transaction, BigDecimal costBasis, BigDecimal proceeds,
                           BigDecimal gain, BigDecimal gainPercent, List<FIFOBatch> batches) {}

    /** A BONUS or SPLIT: units held were multiplied by factor. */
    public record UnitChange(LocalDate date, BigDecimal factor) {}

    public record Position(BigDecimal quantity, BigDecimal avgBuyPrice, BigDecimal totalInvested,
                           LocalDate firstPurchaseDate, List<Disposal> disposals, List<UnitChange> unitChanges) {

        public boolean isOpen() {
            return quantity.signum() > 0;
        }

        public BigDecimal realizedGain() {
            return disposals.stream().map(Disposal::gain).reduce(BigDecimal.ZERO, BigDecimal::add);
        }

        public BigDecimal soldCostBasis() {
            return disposals.stream().map(Disposal::costBasis).reduce(BigDecimal.ZERO, BigDecimal::add);
        }
    }

    private static final class Lot {
        final Long transactionId;
        final LocalDate date;
        BigDecimal quantity;
        BigDecimal price;
        BigDecimal cost;          // including charges
        BigDecimal costAtPrice;   // excluding charges

        Lot(Transaction t, BigDecimal quantity, BigDecimal price, BigDecimal cost, BigDecimal costAtPrice) {
            this.transactionId = t.getId();
            this.date = t.getTransactionDate();
            this.quantity = quantity;
            this.price = price;
            this.cost = cost;
            this.costAtPrice = costAtPrice;
        }
    }

    /**
     * @param transactions all transactions of one user and one symbol, in any order
     * @throws BusinessRuleException if the history is impossible, e.g. a SELL larger than the units held that day
     */
    public static Position replay(List<Transaction> transactions) {
        List<Transaction> ordered = new ArrayList<>(transactions);
        ordered.sort(LEDGER_ORDER);

        Deque<Lot> lots = new ArrayDeque<>();
        List<Disposal> disposals = new ArrayList<>();
        List<UnitChange> unitChanges = new ArrayList<>();
        LocalDate firstPurchase = null;

        for (Transaction t : ordered) {
            switch (t.getTransactionType()) {
                case BUY -> {
                    BigDecimal charges = orZero(t.getCharges());
                    lots.addLast(new Lot(t, t.getQuantity(), t.getPricePerUnit(),
                        t.getTotalAmount().add(charges), t.getTotalAmount()));
                    if (firstPurchase == null) firstPurchase = t.getTransactionDate();
                }
                case SELL -> disposals.add(sell(t, lots));
                case BONUS -> {
                    BigDecimal held = requireHeld(t, lots);
                    lots.addLast(new Lot(t, t.getQuantity(), BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO));
                    unitChanges.add(new UnitChange(t.getTransactionDate(), factor(held, t.getQuantity())));
                }
                case SPLIT -> {
                    BigDecimal held = requireHeld(t, lots);
                    split(lots, held, t.getQuantity());
                    unitChanges.add(new UnitChange(t.getTransactionDate(), factor(held, t.getQuantity())));
                }
                case DIVIDEND -> { }
            }
        }

        BigDecimal quantity = held(lots);
        BigDecimal invested = lots.stream().map(l -> l.cost).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal atPrice = lots.stream().map(l -> l.costAtPrice).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal avgPrice = quantity.signum() > 0
            ? atPrice.divide(quantity, 2, RoundingMode.HALF_UP) : BigDecimal.ZERO;

        return new Position(quantity, avgPrice, invested.setScale(2, RoundingMode.HALF_UP),
            firstPurchase, disposals, unitChanges);
    }

    private static Disposal sell(Transaction t, Deque<Lot> lots) {
        BigDecimal held = held(lots);
        if (held.compareTo(t.getQuantity()) < 0) {
            throw new BusinessRuleException("Insufficient quantity: cannot sell " + plain(t.getQuantity()) + " of "
                + t.getAssetSymbol() + " on " + t.getTransactionDate() + ", only " + plain(held) + " held on that date");
        }

        BigDecimal salePrice = t.getPricePerUnit();
        BigDecimal remaining = t.getQuantity();
        BigDecimal costBasis = BigDecimal.ZERO;
        List<FIFOBatch> batches = new ArrayList<>();

        while (remaining.signum() > 0) {
            Lot lot = lots.peekFirst();
            BigDecimal taken = remaining.min(lot.quantity);
            boolean wholeLot = taken.compareTo(lot.quantity) == 0;

            BigDecimal cost = wholeLot ? lot.cost : share(lot.cost, taken, lot.quantity);
            BigDecimal costAtPrice = wholeLot ? lot.costAtPrice : share(lot.costAtPrice, taken, lot.quantity);
            BigDecimal gain = taken.multiply(salePrice).subtract(cost).setScale(2, RoundingMode.HALF_UP);
            batches.add(new FIFOBatch(lot.transactionId, lot.date, taken, lot.price, salePrice,
                gain, percent(gain, cost)));

            costBasis = costBasis.add(cost);
            remaining = remaining.subtract(taken);
            if (wholeLot) {
                lots.removeFirst();
            } else {
                lot.quantity = lot.quantity.subtract(taken);
                lot.cost = lot.cost.subtract(cost);
                lot.costAtPrice = lot.costAtPrice.subtract(costAtPrice);
            }
        }

        costBasis = costBasis.setScale(2, RoundingMode.HALF_UP);
        BigDecimal proceeds = t.getTotalAmount().subtract(orZero(t.getCharges()));
        BigDecimal gain = proceeds.subtract(costBasis);
        return new Disposal(t, costBasis, proceeds, gain, percent(gain, costBasis), batches);
    }

    private static void split(Deque<Lot> lots, BigDecimal held, BigDecimal added) {
        BigDecimal unallocated = added;
        int left = lots.size();
        for (Lot lot : lots) {
            // The last lot takes the rounding remainder, so the total is exact
            BigDecimal extra = --left == 0 ? unallocated : share(added, lot.quantity, held);
            unallocated = unallocated.subtract(extra);
            lot.quantity = lot.quantity.add(extra);
            lot.price = lot.costAtPrice.divide(lot.quantity, 4, RoundingMode.HALF_UP);
        }
    }

    private static BigDecimal requireHeld(Transaction t, Deque<Lot> lots) {
        BigDecimal held = held(lots);
        if (held.signum() <= 0) {
            throw new BusinessRuleException("No " + t.getAssetSymbol() + " units were held on "
                + t.getTransactionDate() + ", so a " + t.getTransactionType() + " cannot be recorded");
        }
        return held;
    }

    private static BigDecimal held(Deque<Lot> lots) {
        return lots.stream().map(l -> l.quantity).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private static BigDecimal factor(BigDecimal held, BigDecimal added) {
        return held.add(added).divide(held, SCALE, RoundingMode.HALF_UP);
    }

    private static BigDecimal share(BigDecimal amount, BigDecimal part, BigDecimal whole) {
        return amount.multiply(part).divide(whole, SCALE, RoundingMode.HALF_UP);
    }

    private static BigDecimal percent(BigDecimal gain, BigDecimal cost) {
        return cost.signum() > 0
            ? gain.multiply(HUNDRED).divide(cost, 2, RoundingMode.HALF_UP) : BigDecimal.ZERO;
    }

    private static BigDecimal orZero(BigDecimal value) {
        return value != null ? value : BigDecimal.ZERO;
    }

    private static String plain(BigDecimal value) {
        return value.stripTrailingZeros().toPlainString();
    }
}
