import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar } from 'react-chartjs-2';
import CalculatorPage, { CalculatorButtons, EmptyResult } from '../../components/calculators/CalculatorPage';
import SliderField from '../../components/calculators/SliderField';
import ExplainButton from '../../components/ai/ExplainButton';
import { calculatorsApi } from '../../services/api';
import { useCalculator } from '../../hooks/useCalculator';
import { STACKED_MONEY_CHART } from '../../lib/charts';
import { inr } from '../../lib/format';

const DEFAULTS = {
    currentAge: 30, retirementAge: 60, lifeExpectancy: 85, currentMonthlyExpense: 50000, existingCorpus: 0,
    expectedInflationPercent: 6, expectedReturnPreRetirementPercent: 12, expectedReturnPostRetirementPercent: 8,
};

export default function RetirementPlanner() {
    const [form, setForm] = useState(DEFAULTS);
    const { result, inputs, error, loading, runId, calculate, clear } = useCalculator(calculatorsApi.retirement);
    const set = (field) => (value) => setForm(f => ({ ...f, [field]: value }));
    const setAge = (field) => (value) => set(field)(Math.round(value));

    const saving = result?.preRetirementProjections || [];
    const spending = result?.postRetirementProjections || [];
    const years = [...saving, ...spending];
    // What must be invested today, on top of existing savings, to reach the corpus without a SIP
    const lumpsum = result && Math.max(0, Number(result.corpusShortfall))
        / Math.pow(1 + inputs.expectedReturnPreRetirementPercent / 100, result.yearsToRetirement);

    return (
        <CalculatorPage title="Retirement Planner" subtitle="Plan your retirement corpus" form={
            <>
                <h3 style={{ marginBottom: 20 }}>Parameters</h3>
                <SliderField label="Current Age" value={form.currentAge} onChange={setAge('currentAge')} min={18} max={69} suffix=" yrs" />
                <SliderField label="Retirement Age" value={form.retirementAge} onChange={setAge('retirementAge')} min={30} max={75} suffix=" yrs" />
                <SliderField label="Life Expectancy" value={form.lifeExpectancy} onChange={setAge('lifeExpectancy')} min={60} max={100} suffix=" yrs" />
                <SliderField label="Monthly Expense Today" value={form.currentMonthlyExpense} onChange={set('currentMonthlyExpense')} min={10000} max={500000} step={5000} prefix="₹" />
                <SliderField label="Existing Savings" value={form.existingCorpus} onChange={set('existingCorpus')} min={0} max={50000000} step={100000} prefix="₹" />
                <SliderField label="Inflation Rate" value={form.expectedInflationPercent} onChange={set('expectedInflationPercent')} min={2} max={15} step={0.5} suffix="%" />
                <SliderField label="Return Before Retirement" value={form.expectedReturnPreRetirementPercent} onChange={set('expectedReturnPreRetirementPercent')} min={4} max={20} step={0.5} suffix="%" />
                <SliderField label="Return After Retirement" value={form.expectedReturnPostRetirementPercent} onChange={set('expectedReturnPostRetirementPercent')} min={4} max={15} step={0.5} suffix="%" />
                <CalculatorButtons label="Plan Retirement" busyLabel="Planning..." loading={loading} error={error}
                    onCalculate={() => calculate(form)} onReset={() => { setForm(DEFAULTS); clear(); }} />
            </>
        }>
            {!result ? <EmptyResult icon="🏖️">Set the parameters and tap Plan Retirement</EmptyResult> : (
                <>
                    <div className="calc-result-hero">
                        <div className="hero-label">Required Retirement Corpus</div>
                        <div className="hero-value">{inr(result.requiredCorpusAtRetirement)}</div>
                        <div className="hero-sub">Needed at age {inputs.retirementAge} to keep your lifestyle until {inputs.lifeExpectancy}</div>
                    </div>
                    <div className="result-row">
                        <div className="result-card">
                            <div className="result-label">Monthly Expense Today</div>
                            <div className="result-value">{inr(inputs.currentMonthlyExpense)}</div>
                        </div>
                        <div className="result-card">
                            <div className="result-label">Monthly Expense at {inputs.retirementAge}</div>
                            <div className="result-value" style={{ color: '#DC2626' }}>{inr(result.inflatedMonthlyExpenseAtRetirement)}</div>
                            <div className="result-sub">After {inputs.expectedInflationPercent}% yearly inflation</div>
                        </div>
                    </div>
                    <div className="card">
                        <h3 style={{ marginBottom: 16 }}>Corpus Projection</h3>
                        <div className="chart-box">
                            <Bar options={STACKED_MONEY_CHART} data={{
                                labels: years.map(y => `Age ${y.age}`),
                                datasets: [
                                    { label: 'Saving', data: years.map((y, i) => (i < saving.length ? y.corpusAtEnd : null)), backgroundColor: '#9CA3AF', borderRadius: 2 },
                                    { label: 'Retired', data: years.map((y, i) => (i < saving.length ? null : y.corpusAtEnd)), backgroundColor: '#0F172A', borderRadius: 2 },
                                ],
                            }} />
                        </div>
                    </div>
                    <div className="card">
                        <h3 style={{ marginBottom: 16 }}>How to Get There</h3>
                        {inputs.existingCorpus > 0 && (
                            <p className="form-hint" style={{ marginBottom: 12 }}>
                                Your {inr(inputs.existingCorpus)} should grow to {inr(result.projectedExistingCorpusAtRetirement)} by then.
                            </p>
                        )}
                        {Number(result.corpusShortfall) > 0 ? (
                            <div className="result-row">
                                <div className="result-card">
                                    <div className="result-label">Monthly SIP</div>
                                    <div className="result-value">{inr(result.recommendedMonthlySIP)}</div>
                                    <div className="result-sub">Assuming {inputs.expectedReturnPreRetirementPercent}% returns</div>
                                </div>
                                <div className="result-card">
                                    <div className="result-label">Or One Investment Today</div>
                                    <div className="result-value">{inr(lumpsum)}</div>
                                    <div className="result-sub">Instead of the SIP</div>
                                </div>
                            </div>
                        ) : <p>Your existing savings already cover the goal under these assumptions.</p>}
                        <div className="btn-row">
                            <Link to="/calculators/sip" className="btn btn-secondary">Try a step-up SIP →</Link>
                        </div>
                    </div>
                    <ExplainButton key={runId} type="RETIREMENT" inputs={inputs} result={result} />
                </>
            )}
        </CalculatorPage>
    );
}
