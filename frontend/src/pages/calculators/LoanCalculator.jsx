import { useMemo, useState } from 'react';
import { Doughnut } from 'react-chartjs-2';
import CalculatorPage, { CalculatorButtons, EmptyResult } from '../../components/calculators/CalculatorPage';
import SliderField from '../../components/calculators/SliderField';
import Pagination from '../../components/Pagination';
import ExplainButton from '../../components/ai/ExplainButton';
import { calculatorsApi } from '../../services/api';
import { useCalculator } from '../../hooks/useCalculator';
import { MONEY_DOUGHNUT } from '../../lib/charts';
import { inr, percent } from '../../lib/format';

const DEFAULTS = { principal: 3000000, annualInterestRatePercent: 8.5, tenureYears: 20 };
const MONTHS_PER_PAGE = 12;

const byYear = (months) => {
    const years = [];
    months.forEach((m, i) => {
        if (i % 12 === 0) years.push({ label: years.length + 1, openingBalance: m.openingBalance, emi: 0, principalPaid: 0, interestPaid: 0 });
        const y = years.at(-1);
        y.emi += Number(m.emi);
        y.principalPaid += Number(m.principalPaid);
        y.interestPaid += Number(m.interestPaid);
        y.closingBalance = m.closingBalance;
    });
    return years;
};

export default function LoanCalculator() {
    const [form, setForm] = useState(DEFAULTS);
    const [view, setView] = useState('yearly');
    const [page, setPage] = useState(1);
    const { result, inputs, error, loading, runId, calculate, clear } = useCalculator(calculatorsApi.loanAnalyze);
    const set = (field) => (value) => setForm(f => ({ ...f, [field]: value }));

    const months = useMemo(() => (result?.amortizationSchedule || []).map(m => ({ ...m, label: m.month })), [result]);
    const rows = useMemo(() => (view === 'yearly' ? byYear(months)
        : months.slice((page - 1) * MONTHS_PER_PAGE, page * MONTHS_PER_PAGE)), [months, view, page]);

    const run = () => {
        setPage(1);
        const { tenureYears, ...rest } = form;
        calculate(form, { ...rest, tenureMonths: tenureYears * 12 });
    };
    const interestShare = result ? (result.totalInterestPayable / result.totalAmountPayable) * 100 : 0;

    return (
        <CalculatorPage title="Loan EMI Analyzer" subtitle="Calculate EMI and amortization" form={
            <>
                <h3 style={{ marginBottom: 20 }}>Loan Details</h3>
                <SliderField label="Loan Amount" value={form.principal} onChange={set('principal')} min={100000} max={50000000} step={100000} prefix="₹" />
                <SliderField label="Interest Rate" value={form.annualInterestRatePercent} onChange={set('annualInterestRatePercent')} min={4} max={20} step={0.05} suffix="%" />
                <SliderField label="Loan Tenure" value={form.tenureYears} onChange={v => set('tenureYears')(Math.round(v))} min={1} max={30} suffix=" years" />
                <CalculatorButtons label="Analyze Loan" busyLabel="Analyzing..." loading={loading} error={error}
                    onCalculate={run} onReset={() => { setForm(DEFAULTS); setPage(1); clear(); }} />
            </>
        }>
            {!result ? <EmptyResult icon="🏦">Set the loan details and tap Analyze Loan</EmptyResult> : (
                <>
                    <div className="calc-result-hero">
                        <div className="hero-label">Monthly EMI</div>
                        <div className="hero-value">{inr(result.emi)}</div>
                        <div className="hero-facts">
                            <div><small>Total Interest</small>{inr(result.totalInterestPayable)}</div>
                            <div><small>Total Payment</small>{inr(result.totalAmountPayable)}</div>
                        </div>
                    </div>
                    <div className="two-col">
                        <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <div style={{ width: 180, height: 180 }}>
                                <Doughnut options={MONEY_DOUGHNUT} data={{
                                    labels: ['Principal', 'Interest'],
                                    datasets: [{ data: [result.principalAmount, result.totalInterestPayable], backgroundColor: ['#9CA3AF', '#0F172A'], borderWidth: 0, cutout: '70%' }],
                                }} />
                            </div>
                        </div>
                        <div className="result-row">
                            <div className="result-card">
                                <div className="result-label"><span style={{ color: '#9CA3AF' }}>●</span> Principal</div>
                                <div className="result-value">{inr(result.principalAmount)}</div>
                                <div className="result-sub">{percent(100 - interestShare, 1)} of what you pay</div>
                            </div>
                            <div className="result-card">
                                <div className="result-label"><span style={{ color: '#0F172A' }}>●</span> Interest</div>
                                <div className="result-value">{inr(result.totalInterestPayable)}</div>
                                <div className="result-sub">{percent(interestShare, 1)} of what you pay</div>
                            </div>
                        </div>
                    </div>
                    <div className="card">
                        <div className="card-header">
                            <h3>Amortization Schedule</h3>
                            <div className="tab-group" role="group" aria-label="Schedule view">
                                {['yearly', 'monthly'].map(v => (
                                    <button type="button" key={v} className={`tab-btn ${view === v ? 'active' : ''}`} aria-pressed={view === v}
                                        onClick={() => { setView(v); setPage(1); }}>{v === 'yearly' ? 'Yearly' : 'Monthly'}</button>
                                ))}
                            </div>
                        </div>
                        <div className="data-table-wrapper">
                            <table className="data-table">
                                <thead><tr><th>{view === 'yearly' ? 'Year' : 'Month'}</th><th>Opening Balance</th><th>Paid</th><th>Principal</th><th>Interest</th><th>Closing Balance</th></tr></thead>
                                <tbody>{rows.map(r => (
                                    <tr key={r.label}>
                                        <td>{r.label}</td>
                                        <td>{inr(r.openingBalance)}</td>
                                        <td>{inr(r.emi)}</td>
                                        <td>{inr(r.principalPaid)}</td>
                                        <td>{inr(r.interestPaid)}</td>
                                        <td>{inr(r.closingBalance)}</td>
                                    </tr>
                                ))}</tbody>
                            </table>
                        </div>
                        {view === 'monthly' && <Pagination page={page} perPage={MONTHS_PER_PAGE} total={months.length} onChange={setPage} />}
                    </div>
                    <ExplainButton key={runId} type="LOAN_ANALYZE" inputs={inputs} result={{
                        // the monthly schedule is long and adds nothing to an explanation
                        emi: result.emi, principalAmount: result.principalAmount,
                        totalInterestPayable: result.totalInterestPayable, totalAmountPayable: result.totalAmountPayable,
                    }} />
                </>
            )}
        </CalculatorPage>
    );
}
