import { useState } from 'react';
import { Bar } from 'react-chartjs-2';
import CalculatorPage, { CalculatorButtons, EmptyResult } from '../../components/calculators/CalculatorPage';
import SliderField from '../../components/calculators/SliderField';
import ExplainButton from '../../components/ai/ExplainButton';
import { STACKED_MONEY_CHART } from '../../lib/charts';
import { inr, percent } from '../../lib/format';

const DEFAULTS = { monthlyDeposit: 5000, interestRate: 7, tenureYears: 5 };

/** Deposits at the start of each month, interest compounded monthly. */
const compute = ({ monthlyDeposit, interestRate, tenureYears }) => {
    const growth = 1 + interestRate / 1200;
    const yearly = [];
    let balance = 0;
    for (let month = 1; month <= tenureYears * 12; month++) {
        balance = (balance + monthlyDeposit) * growth;
        if (month % 12 === 0) yearly.push({ year: month / 12, value: Math.round(balance), deposited: monthlyDeposit * month });
    }
    const totalDeposited = monthlyDeposit * tenureYears * 12;
    return { maturity: Math.round(balance), totalDeposited, interest: Math.round(balance - totalDeposited), yearly };
};

export default function RDCalculator() {
    const [form, setForm] = useState(DEFAULTS);
    const [run, setRun] = useState(null); // { id, inputs, result }
    const set = (field) => (value) => setForm(f => ({ ...f, [field]: value }));

    return (
        <CalculatorPage title="RD Calculator" subtitle="Recurring Deposit maturity calculator" form={
            <>
                <h3 style={{ marginBottom: 20 }}>RD Details</h3>
                <SliderField label="Monthly Deposit" value={form.monthlyDeposit} onChange={set('monthlyDeposit')} min={100} max={100000} step={100} prefix="₹" />
                <SliderField label="Interest Rate" value={form.interestRate} onChange={set('interestRate')} min={1} max={12} step={0.05} suffix="%" />
                <SliderField label="Tenure" value={form.tenureYears} onChange={v => set('tenureYears')(Math.round(v))} min={1} max={15} suffix=" years" />
                <CalculatorButtons label="Calculate" onCalculate={() => setRun({ id: Date.now(), inputs: form, result: compute(form) })}
                    onReset={() => { setForm(DEFAULTS); setRun(null); }} />
                <p className="form-hint" style={{ marginTop: 12 }}>Uses monthly compounding. Many banks compound RDs quarterly, which pays slightly less.</p>
            </>
        }>
            {!run ? <EmptyResult icon="🪙">Adjust the values and tap Calculate</EmptyResult> : (
                <>
                    <div className="calc-result-hero">
                        <div className="hero-label">Maturity Amount</div>
                        <div className="hero-value">{inr(run.result.maturity)}</div>
                        <div className="hero-sub">{inr(run.inputs.monthlyDeposit)} a month for {run.inputs.tenureYears} years at {run.inputs.interestRate}%</div>
                    </div>
                    <div className="result-row">
                        <div className="result-card"><div className="result-label">Total Deposited</div><div className="result-value">{inr(run.result.totalDeposited)}</div></div>
                        <div className="result-card"><div className="result-label">Total Interest</div><div className="result-value">{inr(run.result.interest)}</div><div className="result-sub">{percent((run.result.interest / run.result.totalDeposited) * 100)} of deposits</div></div>
                    </div>
                    <div className="card">
                        <div className="chart-box">
                            <Bar options={STACKED_MONEY_CHART} data={{
                                labels: run.result.yearly.map(y => `Y${y.year}`),
                                datasets: [
                                    { label: 'Deposited', data: run.result.yearly.map(y => y.deposited), backgroundColor: '#9CA3AF', borderRadius: 3 },
                                    { label: 'Interest', data: run.result.yearly.map(y => y.value - y.deposited), backgroundColor: '#0F172A', borderRadius: 3 },
                                ],
                            }} />
                        </div>
                    </div>
                    <ExplainButton key={run.id} type="RD" inputs={run.inputs} result={run.result} />
                </>
            )}
        </CalculatorPage>
    );
}
