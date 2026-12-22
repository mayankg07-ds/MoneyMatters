package com.moneymatters.portfolio.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * @param points              oldest first
 * @param symbolsValuedAtCost symbols without historical prices; they are counted at purchase cost
 */
public record PortfolioHistoryResponse(List<Point> points, List<String> symbolsValuedAtCost) {
    public record Point(LocalDate date, BigDecimal invested, BigDecimal value) {}
}
