import { useState } from 'react';
import { Line } from 'react-chartjs-2';
import CalculatorPage, { CalculatorButtons, EmptyResult } from '../../components/calculators/CalculatorPage';
import SliderField from '../../components/calculators/SliderField';
import ExplainButton from '../../components/ai/ExplainButton';
import { calculatorsApi } from '../../services/api';
import { useCalculator } from '../../hooks/useCalculator';
import { MONEY_AXIS_CHART } from '../../lib/charts';
import { inr } from '../../lib/format';

const DEFAULTS = { monthlySIP: 10000, expectedAnnualReturnPercent: 12, years: 10, annualStepupPercent: 10 };

export default function SIPCalculator() {
    const [form, setForm] = useState(DEFAULTS);
    const { result, inputs, error, loading, runId, calculate, clear } = useCalculator(calculatorsApi.sipStepup);
    const set = (field) => (value) => setForm(f => ({ ...f, [field]: value }));
    const yearly = result?.yearlyBreakdown || [];

    return (
        <CalculatorPage title="SIP Step-up Calculator" subtitle="Calculate returns with annual step-up" form={
            <>
                <h3 style={{ marginBottom: 20 }}>Investment Parameters</h3>
                <SliderField label="Monthly SIP Amount" value={form.monthlySIP} onChange={set('monthlySIP')} min={500} max={500000} step={500} prefix="₹" />
                <SliderField label="Expected Return Rate" value={form.expectedAnnualReturnPercent} onChange={set('expectedAnnualReturnPercent')} min={1} max={30} step={0.5} suffix="%" />
                <SliderField label="Time Period" value={form.years} onChange={v => set('years')(Math.round(v))} min={1} max={40} suffix=" yrs" />
                <SliderField label="Annual Step-up" value={form.annualStepupPercent} onChange={set('annualStepupPercent')} min={0} max={50} suffix="%" />
                <CalculatorButtons label="Calculate Returns" busyLabel="Calculating..." loading={loading} error={error}
                    onCalculate={() => calculate(form)} onReset={() => { setForm(DEFAULTS); clear(); }} />
            </>
        }>
            {!result ? <EmptyResult icon="📈">Adjust the parameters and tap Calculate Returns</EmptyResult> : (
                <>
                    <div className="calc-result-hero">
                        <div className="hero-label">Maturity Value</div>
                        <div className="hero-value">{inr(result.maturityValue)}</div>
                        <div className="hero-sub">After {inputs.years} years with {inputs.annualStepupPercent}% annual step-up</div>
                    </div>
                    <div className="result-row">
                        <div className="result-card"><div className="result-label">Total Invested</div><div className="result-value">{inr(result.totalInvested)}</div></div>
                        <div className="result-card"><div className="result-label">Wealth Gained</div><div className="result-value">{inr(result.wealthGained)}</div></div>
                    </div>
                    <div className="card">
                        <h3 style={{ marginBottom: 16 }}>Growth Projection</h3>
                        <div className="chart-box">
                            <Line options={MONEY_AXIS_CHART} data={{
                                labels: yearly.map(y => `Y${y.year}`),
                                datasets: [
                                    { label: 'Value', data: yearly.map(y => y.cumulativeValue), borderColor: '#0F172A', backgroundColor: 'rgba(15, 23, 42, 0.08)', fill: true, tension: 0.3, pointRadius: 2 },
                                    { label: 'Invested', data: yearly.map(y => y.cumulativeInvested), borderColor: '#9CA3AF', borderDash: [6, 4], tension: 0.3, pointRadius: 0 },
                                ],
                            }} />
                        </div>
                    </div>
                    <ExplainButton key={runId} type="SIP_STEPUP" inputs={inputs} result={result} />
                </>
            )}
        </CalculatorPage>
    );
}
