package com.moneymatters.calculators.service;

import com.moneymatters.calculators.dto.*;
import com.moneymatters.calculators.util.CalculationUtils;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class RetirementPlannerServiceImpl implements RetirementPlannerService {

    private final FinancialMathService financialMathService;

    @Override
    public RetirementPlanResponse calculateRetirementPlan(RetirementPlanRequest request) {
        log.info("Calculating retirement plan: {}", request);

        // Validation: retirement age > current age
        if (request.getRetirementAge() <= request.getCurrentAge()) {
            log.warn("Invalid: retirement age <= current age");
            return createEmptyResponse();
        }

        // Validation: life expectancy >= retirement age
        if (request.getLifeExpectancy() < request.getRetirementAge()) {
            log.warn("Invalid: life expectancy < retirement age");
            return createEmptyResponse();
        }

        // Continue with calculation...
        int yearsToRetirement = request.getRetirementAge() - request.getCurrentAge();
        int yearsInRetirement = request.getLifeExpectancy() - request.getRetirementAge();

        // Monthly expense at retirement (inflated)
        BigDecimal inflatedMonthlyExpense = financialMathService.adjustForInflation(
            request.getCurrentMonthlyExpense(),
            request.getExpectedInflationPercent(),
            yearsToRetirement
        );
        BigDecimal inflatedAnnualExpense = inflatedMonthlyExpense
            .multiply(new BigDecimal(12));

        BigDecimal requiredCorpus = calculateRequiredCorpus(
            inflatedMonthlyExpense,
            request.getExpectedInflationPercent(),
            request.getExpectedReturnPostRetirementPercent(),
            yearsInRetirement
        );

        // Existing corpus grown till retirement
        BigDecimal projectedExistingCorpus = financialMathService.calculateFutureValueMonthly(
            request.getExistingCorpus(),
            request.getExpectedReturnPreRetirementPercent(),
            yearsToRetirement * 12
        );

        // Shortfall
        BigDecimal corpusShortfall = requiredCorpus.subtract(projectedExistingCorpus);
        if (corpusShortfall.compareTo(BigDecimal.ZERO) < 0) {
            corpusShortfall = BigDecimal.ZERO; // No shortfall
        }

        BigDecimal recommendedMonthlySIP = BigDecimal.ZERO;
        BigDecimal totalSIPInvestment = BigDecimal.ZERO;

        if (corpusShortfall.compareTo(BigDecimal.ZERO) > 0 && yearsToRetirement > 0) {
            recommendedMonthlySIP = calculateReverseSIP(
                corpusShortfall,
                request.getExpectedReturnPreRetirementPercent(),
                yearsToRetirement
            );

            totalSIPInvestment = recommendedMonthlySIP
                .multiply(new BigDecimal(yearsToRetirement * 12));
        }

        // Pre-retirement projections
        List<YearlyRetirementProjection> preRetirementProjections =
            generatePreRetirementProjections(
                request.getCurrentAge(),
                yearsToRetirement,
                request.getExistingCorpus(),
                recommendedMonthlySIP,
                request.getExpectedReturnPreRetirementPercent()
            );

        // Post-retirement projections
        List<YearlyRetirementProjection> postRetirementProjections =
            generatePostRetirementProjections(
                request.getRetirementAge(),
                yearsInRetirement,
                requiredCorpus,
                inflatedMonthlyExpense,
                request.getExpectedInflationPercent(),
                request.getExpectedReturnPostRetirementPercent()
            );

        // Combine pre and post projections for chart
        List<ChartPoint> chartPoints = new ArrayList<>();

        for (YearlyRetirementProjection proj : preRetirementProjections) {
            chartPoints.add(new ChartPoint(
                "Age " + proj.getAge(),
                proj.getCorpusAtEnd()
            ));
        }

        for (YearlyRetirementProjection proj : postRetirementProjections) {
            chartPoints.add(new ChartPoint(
                "Age " + proj.getAge(),
                proj.getCorpusAtEnd()
            ));
        }

        return new RetirementPlanResponse(
            CalculationUtils.format(inflatedMonthlyExpense),
            CalculationUtils.format(inflatedAnnualExpense),
            CalculationUtils.format(requiredCorpus),
            CalculationUtils.format(projectedExistingCorpus),
            CalculationUtils.format(corpusShortfall),
            CalculationUtils.format(recommendedMonthlySIP),
            CalculationUtils.format(totalSIPInvestment),
            yearsToRetirement,
            yearsInRetirement,
            preRetirementProjections,
            postRetirementProjections,
            chartPoints
        );
    }

    private BigDecimal calculateReverseSIP(
        BigDecimal targetAmount,
        BigDecimal annualReturnPercent,
        int years) {

        int months = years * 12;
        BigDecimal monthlyRate = CalculationUtils.percentToDecimal(annualReturnPercent)
            .divide(new BigDecimal(12), 10, java.math.RoundingMode.HALF_UP);

        if (monthlyRate.compareTo(BigDecimal.ZERO) == 0) {
            return CalculationUtils.safeDivide(targetAmount, new BigDecimal(months));
        }

        // Reverse SIP formula: SIP = Target × r / [(1+r)^n - 1]
        BigDecimal base = BigDecimal.ONE.add(monthlyRate);
        BigDecimal powerN = CalculationUtils.power(base, months);
        BigDecimal denominator = powerN.subtract(BigDecimal.ONE);

        BigDecimal monthlySIP = CalculationUtils.safeDivide(
            targetAmount.multiply(monthlyRate),
            denominator
        );

        return CalculationUtils.format(monthlySIP);
    }

    /**
     * Corpus that pays the expenses until life expectancy. Expenses keep rising with inflation after
     * retirement, so each year is priced on its own and discounted back to the retirement date.
     * Working backwards does both at once: need(year) = need(next year) discounted 12 months + this year's expenses.
     */
    private BigDecimal calculateRequiredCorpus(
        BigDecimal firstMonthlyExpense, BigDecimal inflationPercent,
        BigDecimal annualReturnPercent, int years) {

        BigDecimal twelveMonthGrowth = financialMathService.calculateAnnualGrowthFactor(annualReturnPercent);
        BigDecimal corpus = BigDecimal.ZERO;
        for (int year = years - 1; year >= 0; year--) {
            BigDecimal monthlyExpense = financialMathService.adjustForInflation(
                firstMonthlyExpense, inflationPercent, year);
            corpus = CalculationUtils.safeDivide(corpus, twelveMonthGrowth)
                .add(financialMathService.calculatePresentValueAnnuity(monthlyExpense, annualReturnPercent, 12));
        }
        return corpus;
    }

    private List<YearlyRetirementProjection> generatePreRetirementProjections(
        int startAge, int years, BigDecimal startingCorpus,
        BigDecimal monthlySIP, BigDecimal annualReturnPercent) {

        List<YearlyRetirementProjection> projections = new ArrayList<>();
        BigDecimal corpus = startingCorpus;
        BigDecimal yearlySIP = monthlySIP.multiply(new BigDecimal(12));

        for (int year = 1; year <= years; year++) {
            BigDecimal corpusAtStart = corpus;
            // Same monthly compounding as the recommended SIP, so the last year lands on the target corpus
            corpus = financialMathService.calculateFutureValueMonthly(corpusAtStart, annualReturnPercent, 12)
                .add(financialMathService.calculateAnnuityFutureValue(monthlySIP, annualReturnPercent, 12));

            projections.add(new YearlyRetirementProjection(
                year,
                startAge + year,
                CalculationUtils.format(corpusAtStart),
                CalculationUtils.format(yearlySIP),
                BigDecimal.ZERO, // No withdrawals yet
                CalculationUtils.format(corpus.subtract(corpusAtStart).subtract(yearlySIP)),
                CalculationUtils.format(corpus)
            ));
        }

        return projections;
    }

    private List<YearlyRetirementProjection> generatePostRetirementProjections(
        int retirementAge, int years, BigDecimal startingCorpus, BigDecimal firstMonthlyExpense,
        BigDecimal inflationPercent, BigDecimal annualReturnPercent) {

        List<YearlyRetirementProjection> projections = new ArrayList<>();
        BigDecimal corpus = startingCorpus;

        for (int year = 1; year <= years; year++) {
            BigDecimal corpusAtStart = corpus;
            BigDecimal monthlyExpense = financialMathService.adjustForInflation(
                firstMonthlyExpense, inflationPercent, year - 1);
            BigDecimal yearlyWithdrawal = monthlyExpense.multiply(new BigDecimal(12));

            corpus = financialMathService.calculateFutureValueMonthly(corpusAtStart, annualReturnPercent, 12)
                .subtract(financialMathService.calculateAnnuityFutureValue(monthlyExpense, annualReturnPercent, 12))
                .max(BigDecimal.ZERO);

            projections.add(new YearlyRetirementProjection(
                year,
                retirementAge + year,
                CalculationUtils.format(corpusAtStart),
                BigDecimal.ZERO, // No SIP contributions
                CalculationUtils.format(yearlyWithdrawal),
                CalculationUtils.format(corpus.subtract(corpusAtStart).add(yearlyWithdrawal)),
                CalculationUtils.format(corpus)
            ));
        }

        return projections;
    }

    private RetirementPlanResponse createEmptyResponse() {
        return new RetirementPlanResponse(
            BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO,
            BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO,
            BigDecimal.ZERO, 0, 0,
            new ArrayList<>(), new ArrayList<>(), new ArrayList<>()
        );
    }
}
