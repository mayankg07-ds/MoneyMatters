import { useState } from 'react';
import { Bar } from 'react-chartjs-2';
import CalculatorPage, { CalculatorButtons, EmptyResult } from '../../components/calculators/CalculatorPage';
import SliderField from '../../components/calculators/SliderField';
import ExplainButton from '../../components/ai/ExplainButton';
import { STACKED_MONEY_CHART } from '../../lib/charts';
import { inr, percent } from '../../lib/format';

const DEFAULTS = { principal: 100000, rate: 7, tenure: 5, compounding: 'quarterly' };
const PERIODS = { monthly: 12, quarterly: 4, 'half-yearly': 2, yearly: 1 };

const compute = ({ principal, rate, tenure, compounding }) => {
    const n = PERIODS[compounding];
    const valueAfter = (years) => principal * Math.pow(1 + rate / (100 * n), n * years);
    return {
        maturity: Math.round(valueAfter(tenure)),
        interest: Math.round(valueAfter(tenure) - principal),
        effectiveAnnualRate: (valueAfter(1) / principal - 1) * 100,
        yearly: Array.from({ length: tenure }, (_, i) => ({ year: i + 1, interest: Math.round(valueAfter(i + 1) - principal) })),
    };
};

export default function FDCalculator() {
    const [form, setForm] = useState(DEFAULTS);
    const [run, setRun] = useState(null); // { id, inputs, result }
    const set = (field) => (value) => setForm(f => ({ ...f, [field]: value }));

    return (
        <CalculatorPage title="FD Calculator" subtitle="Fixed Deposit maturity calculator" form={
            <>
                <h3 style={{ marginBottom: 20 }}>FD Details</h3>
                <SliderField label="Principal Amount" value={form.principal} onChange={set('principal')} min={1000} max={10000000} step={1000} prefix="₹" />
                <SliderField label="Interest Rate" value={form.rate} onChange={set('rate')} min={1} max={15} step={0.05} suffix="%" />
                <SliderField label="Tenure" value={form.tenure} onChange={v => set('tenure')(Math.round(v))} min={1} max={30} suffix=" years" />
                <div className="input-group">
                    <label htmlFor="compounding">Compounding</label>
                    <select id="compounding" className="select-field" value={form.compounding} onChange={e => set('compounding')(e.target.value)}>
                        <option value="monthly">Monthly</option>
                        <option value="quarterly">Quarterly (most banks)</option>
                        <option value="half-yearly">Half-Yearly</option>
                        <option value="yearly">Yearly</option>
                    </select>
                </div>
                <CalculatorButtons label="Calculate" onCalculate={() => setRun({ id: Date.now(), inputs: form, result: compute(form) })}
                    onReset={() => { setForm(DEFAULTS); setRun(null); }} />
            </>
        }>
            {!run ? <EmptyResult icon="🏛️">Adjust the values and tap Calculate</EmptyResult> : (
                <>
                    <div className="calc-result-hero">
                        <div className="hero-label">Maturity Amount</div>
                        <div className="hero-value">{inr(run.result.maturity)}</div>
                        <div className="hero-sub">{inr(run.inputs.principal)} after {run.inputs.tenure} years at {run.inputs.rate}%</div>
                    </div>
                    <div className="result-row">
                        <div className="result-card"><div className="result-label">Total Interest</div><div className="result-value">{inr(run.result.interest)}</div><div className="result-sub">Before tax</div></div>
                        <div className="result-card"><div className="result-label">Effective Yearly Rate</div><div className="result-value">{percent(run.result.effectiveAnnualRate)}</div><div className="result-sub">After {run.inputs.compounding} compounding</div></div>
                    </div>
                    <div className="card">
                        <div className="chart-box">
                            <Bar options={STACKED_MONEY_CHART} data={{
                                labels: run.result.yearly.map(y => `Y${y.year}`),
                                datasets: [
                                    { label: 'Principal', data: run.result.yearly.map(() => run.inputs.principal), backgroundColor: '#9CA3AF', borderRadius: 3 },
                                    { label: 'Interest', data: run.result.yearly.map(y => y.interest), backgroundColor: '#0F172A', borderRadius: 3 },
                                ],
                            }} />
                        </div>
                    </div>
                    <ExplainButton key={run.id} type="FD" inputs={run.inputs} result={run.result} />
                </>
            )}
        </CalculatorPage>
    );
}
