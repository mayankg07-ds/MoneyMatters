import { useState } from 'react';
import { Line } from 'react-chartjs-2';
import CalculatorPage, { CalculatorButtons, EmptyResult } from '../../components/calculators/CalculatorPage';
import SliderField from '../../components/calculators/SliderField';
import ExplainButton from '../../components/ai/ExplainButton';
import { MONEY_AXIS_CHART } from '../../lib/charts';
import { inr, percent } from '../../lib/format';

const PPF_RATE = 7.1; // set by the government every quarter: check before relying on it
const DEFAULTS = { annualInvestment: 150000, tenureYears: 15 };

/** The whole amount is deposited at the start of each year, so it earns interest for all 12 months. */
const compute = ({ annualInvestment, tenureYears }) => {
    const yearly = [];
    let balance = 0;
    for (let year = 1; year <= tenureYears; year++) {
        balance = (balance + annualInvestment) * (1 + PPF_RATE / 100);
        yearly.push({ year, balance: Math.round(balance), deposited: annualInvestment * year });
    }
    const totalDeposited = annualInvestment * tenureYears;
    return { maturity: Math.round(balance), totalDeposited, interest: Math.round(balance - totalDeposited), yearly };
};

export default function PPFCalculator() {
    const [form, setForm] = useState(DEFAULTS);
    const [run, setRun] = useState(null); // { id, inputs, result }
    const set = (field) => (value) => setForm(f => ({ ...f, [field]: value }));

    return (
        <CalculatorPage title="PPF Calculator" subtitle="Public Provident Fund calculator" form={
            <>
                <h3 style={{ marginBottom: 12 }}>PPF Details</h3>
                <p className="form-hint" style={{ marginBottom: 20 }}>Uses a rate of {PPF_RATE}% a year. The government reviews it every quarter.</p>
                <SliderField label="Yearly Investment" value={form.annualInvestment} onChange={set('annualInvestment')} min={500} max={150000} step={500} prefix="₹" />
                <SliderField label="Tenure" value={form.tenureYears} onChange={v => set('tenureYears')(15 + Math.round((v - 15) / 5) * 5)} min={15} max={50} step={5} suffix=" years" />
                <p className="form-hint">15 years at least, then extended 5 years at a time.</p>
                <CalculatorButtons label="Calculate" onCalculate={() => setRun({ id: Date.now(), inputs: form, result: compute(form) })}
                    onReset={() => { setForm(DEFAULTS); setRun(null); }} />
            </>
        }>
            {!run ? <EmptyResult icon="🛡️">Adjust the values and tap Calculate</EmptyResult> : (
                <>
                    <div className="calc-result-hero">
                        <div className="hero-label">Maturity Amount</div>
                        <div className="hero-value">{inr(run.result.maturity)}</div>
                        <div className="hero-sub">{inr(run.inputs.annualInvestment)} a year for {run.inputs.tenureYears} years, tax-free</div>
                    </div>
                    <div className="result-row">
                        <div className="result-card"><div className="result-label">Total Deposited</div><div className="result-value">{inr(run.result.totalDeposited)}</div></div>
                        <div className="result-card"><div className="result-label">Total Interest</div><div className="result-value">{inr(run.result.interest)}</div><div className="result-sub">{percent((run.result.interest / run.result.totalDeposited) * 100, 1)} of deposits</div></div>
                    </div>
                    <div className="card">
                        <div className="chart-box">
                            <Line options={MONEY_AXIS_CHART} data={{
                                labels: run.result.yearly.map(y => `Y${y.year}`),
                                datasets: [
                                    { label: 'Balance', data: run.result.yearly.map(y => y.balance), borderColor: '#0F172A', backgroundColor: 'rgba(15, 23, 42, 0.08)', fill: true, tension: 0.3, pointRadius: 2, borderWidth: 2 },
                                    { label: 'Deposited', data: run.result.yearly.map(y => y.deposited), borderColor: '#9CA3AF', borderDash: [6, 4], pointRadius: 0, borderWidth: 2 },
                                ],
                            }} />
                        </div>
                        <p className="form-hint" style={{ marginTop: 16 }}>
                            <strong>Tax:</strong> interest and maturity are tax-free. Deposits up to ₹1.5 lakh a year qualify for the Section 80C deduction, under the old tax regime only.
                        </p>
                    </div>
                    <ExplainButton key={run.id} type="PPF" inputs={{ ...run.inputs, ppfRate: PPF_RATE }} result={run.result} />
                </>
            )}
        </CalculatorPage>
    );
}
