package com.moneymatters.calculators.dto;

import lombok.AllArgsConstructor;
import lombok.Data;

import java.math.BigDecimal;

@Data
@AllArgsConstructor
public class YearlyBreakdown {
    private Integer year;
    private BigDecimal monthlySIP;
    private BigDecimal yearlyContribution;
    private BigDecimal valueAtYearEnd;
    private BigDecimal valueAtMaturity; // valueAtYearEnd grown till final year
    private BigDecimal cumulativeInvested; // everything paid in so far
    private BigDecimal cumulativeValue;    // portfolio value at the end of this year
}

