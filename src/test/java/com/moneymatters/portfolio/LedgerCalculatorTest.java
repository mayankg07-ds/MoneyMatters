package com.moneymatters.portfolio;

import com.moneymatters.common.exception.BusinessRuleException;
import com.moneymatters.portfolio.entity.Transaction;
import com.moneymatters.portfolio.entity.Transaction.TransactionType;
import com.moneymatters.portfolio.util.LedgerCalculator;
import com.moneymatters.portfolio.util.LedgerCalculator.Position;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static com.moneymatters.portfolio.entity.Transaction.TransactionType.*;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class LedgerCalculatorTest {

    private long nextId = 1;

    @Test
    void secondSellUsesTheLotsTheFirstSellLeftOver() {
        Position p = LedgerCalculator.replay(List.of(
            txn(BUY, 1, "10", "100", "0"), txn(BUY, 2, "10", "200", "0"),
            txn(SELL, 3, "10", "300", "0"), txn(SELL, 4, "5", "300", "0")));

        assertMoney("5", p.quantity());
        assertMoney("1000", p.totalInvested()); // 5 units of the 200-rupee lot; the old code said 1500
        assertMoney("2500", p.realizedGain());  // 10 x (300-100) + 5 x (300-200)
        assertMoney("200", p.avgBuyPrice());
    }

    @Test
    void chargesReduceTheGainOnBothSides() {
        Position p = LedgerCalculator.replay(List.of(
            txn(BUY, 1, "10", "100", "20"), txn(SELL, 2, "5", "150", "15")));

        assertMoney("510", p.totalInvested());
        assertMoney("225", p.realizedGain()); // 750 - 15 - half of 1020
    }

    @Test
    void bonusUnitsAreFreeAndCanBeSold() {
        Position p = LedgerCalculator.replay(List.of(
            txn(BUY, 1, "10", "100", "0"), txn(BONUS, 2, "10", "0", "0"), txn(SELL, 3, "15", "60", "0")));

        assertMoney("5", p.quantity());
        assertMoney("0", p.totalInvested());
        assertMoney("-100", p.realizedGain()); // 15 x 60 - 1000: the paid lot goes first
    }

    @Test
    void splitKeepsTheCostAndScalesEveryLot() {
        // 1:5 split of 30 shares adds 120
        Position p = LedgerCalculator.replay(List.of(
            txn(BUY, 1, "10", "100", "0"), txn(BUY, 2, "20", "200", "0"),
            txn(SPLIT, 3, "120", "0", "0"), txn(SELL, 4, "50", "50", "0")));

        assertMoney("100", p.quantity());
        assertMoney("4000", p.totalInvested());
        assertMoney("1500", p.realizedGain()); // the first lot is now 50 shares costing 1000
    }

    @Test
    void recordingOrderDoesNotMatterOnlyDatesDo() {
        Transaction buy = txn(BUY, 1, "10", "100", "0");
        Transaction sell = txn(SELL, 5, "10", "120", "0");
        assertMoney("200", LedgerCalculator.replay(List.of(sell, buy)).realizedGain());
    }

    @Test
    void sellingBeforeBuyingIsRejected() {
        BusinessRuleException e = assertThrows(BusinessRuleException.class, () -> LedgerCalculator.replay(List.of(
            txn(SELL, 1, "5", "100", "0"), txn(BUY, 2, "10", "100", "0"))));
        assertTrue(e.getMessage().contains("only 0 held"), e.getMessage());
    }

    private Transaction txn(TransactionType type, int day, String qty, String price, String charges) {
        BigDecimal total = new BigDecimal(qty).multiply(new BigDecimal(price)).setScale(2);
        return Transaction.builder().id(nextId++).transactionType(type).assetSymbol("TEST")
            .transactionDate(LocalDate.of(2024, 1, day)).quantity(new BigDecimal(qty))
            .pricePerUnit(new BigDecimal(price)).totalAmount(total).charges(new BigDecimal(charges)).build();
    }

    private static void assertMoney(String expected, BigDecimal actual) {
        assertEquals(0, new BigDecimal(expected).compareTo(actual), "expected " + expected + " but was " + actual);
    }
}
