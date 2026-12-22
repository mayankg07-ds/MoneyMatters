import { useState } from 'react';
import { Line, Doughnut } from 'react-chartjs-2';
import CalculatorPage, { CalculatorButtons, EmptyResult } from '../../components/calculators/CalculatorPage';
import SliderField from '../../components/calculators/SliderField';
import ExplainButton from '../../components/ai/ExplainButton';
import { calculatorsApi } from '../../services/api';
import { useCalculator } from '../../hooks/useCalculator';
import { MONEY_AXIS_CHART, MONEY_DOUGHNUT } from '../../lib/charts';
import { inr, percent } from '../../lib/format';

const DEFAULTS = {
    startingCorpus: 5000000, monthlyWithdrawal: 30000, expectedAnnualReturnPercent: 8,
    durationYears: 20, inflationAdjusted: false, inflationPercent: 6,
};

export default function SWPCalculator() {
    const [form, setForm] = useState(DEFAULTS);
    const { result, inputs, error, loading, runId, calculate, clear } = useCalculator(calculatorsApi.swp);
    const set = (field) => (value) => setForm(f => ({ ...f, [field]: value }));
    const yearly = result?.yearlySummary || [];
    const run = () => calculate({ ...form, inflationPercent: form.inflationAdjusted ? form.inflationPercent : 0 });

    return (
        <CalculatorPage title="SWP Calculator" subtitle="Systematic Withdrawal Plan for regular income" form={
            <>
                <h3 style={{ marginBottom: 20 }}>Withdrawal Parameters</h3>
                <SliderField label="Starting Corpus" value={form.startingCorpus} onChange={set('startingCorpus')} min={100000} max={100000000} step={100000} prefix="₹" />
                <SliderField label="Monthly Withdrawal" value={form.monthlyWithdrawal} onChange={set('monthlyWithdrawal')} min={1000} max={500000} step={1000} prefix="₹" />
                <SliderField label="Expected Return" value={form.expectedAnnualReturnPercent} onChange={set('expectedAnnualReturnPercent')} min={1} max={20} step={0.5} suffix="%" />
                <SliderField label="Duration" value={form.durationYears} onChange={v => set('durationYears')(Math.round(v))} min={1} max={50} suffix=" years" />
                <label style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 44, margin: '8px 0', cursor: 'pointer' }}>
                    <input type="checkbox" role="switch" className="switch" checked={form.inflationAdjusted} onChange={e => set('inflationAdjusted')(e.target.checked)} />
                    Raise withdrawals with inflation
                </label>
                {form.inflationAdjusted && (
                    <SliderField label="Inflation Rate" value={form.inflationPercent} onChange={set('inflationPercent')} min={0} max={15} step={0.5} suffix="%" />
                )}
                <CalculatorButtons label="Calculate SWP" busyLabel="Calculating..." loading={loading} error={error}
                    onCalculate={run} onReset={() => { setForm(DEFAULTS); clear(); }} />
            </>
        }>
            {!result ? <EmptyResult icon="💎">Set the parameters and tap Calculate SWP</EmptyResult> : (
                <>
                    <div className={`calc-result-hero ${result.isSustainable ? '' : 'negative'}`}>
                        <div className="hero-label">{result.isSustainable ? 'Your money lasts' : 'Your money runs out'}</div>
                        <div style={{ margin: '8px auto 0', maxWidth: 420 }}>{result.sustainabilityMessage}</div>
                        <div className="hero-facts">
                            <div><small>Withdrawal Rate</small>{percent(result.withdrawalRate, 1)} a year</div>
                            <div><small>Rule of Thumb</small>{percent(result.safeWithdrawalRate, 1)} a year</div>
                        </div>
                    </div>
                    <div className="result-row three">
                        <div className="result-card"><div className="result-label">Total Withdrawn</div><div className="result-value">{inr(result.totalWithdrawn)}</div></div>
                        <div className="result-card"><div className="result-label">Returns Earned</div><div className="result-value">{inr(result.totalReturnsEarned)}</div></div>
                        <div className="result-card"><div className="result-label">Final Corpus</div><div className="result-value">{inr(result.finalCorpusValue)}</div></div>
                    </div>
                    <div className="two-col">
                        <div className="card">
                            <h3 style={{ marginBottom: 16 }}>Corpus Over Time</h3>
                            <div className="chart-box" style={{ height: 220 }}>
                                <Line options={MONEY_AXIS_CHART} data={{
                                    labels: yearly.map(y => `Y${y.year}`),
                                    datasets: [{ label: 'Corpus', data: yearly.map(y => y.endingCorpus), borderColor: '#0F172A', backgroundColor: 'rgba(15, 23, 42, 0.08)', fill: true, tension: 0.3, pointRadius: 2 }],
                                }} />
                            </div>
                        </div>
                        <div className="card" style={{ display: 'flex', alignItems: 'center', flexDirection: 'column', gap: 12 }}>
                            <h3>Where the Money Went</h3>
                            <div style={{ width: 170, height: 170 }}>
                                <Doughnut options={MONEY_DOUGHNUT} data={{
                                    labels: ['Withdrawn', 'Left at the end'],
                                    datasets: [{ data: [result.totalWithdrawn, result.finalCorpusValue], backgroundColor: ['#0F172A', '#9CA3AF'], borderWidth: 0, cutout: '65%' }],
                                }} />
                            </div>
                            <p className="form-hint"><span style={{ color: '#0F172A' }}>●</span> Withdrawn &nbsp; <span style={{ color: '#9CA3AF' }}>●</span> Left at the end</p>
                        </div>
                    </div>
                    <div className="card">
                        <div className="card-header"><h3>Yearly Summary</h3></div>
                        <div className="data-table-wrapper">
                            <table className="data-table">
                                <thead><tr><th>Year</th><th>Opening</th><th>Returns</th><th>Withdrawn</th><th>Closing</th><th>Corpus</th></tr></thead>
                                <tbody>
                                    {yearly.map(y => (
                                        <tr key={y.year}>
                                            <td>{y.year}</td>
                                            <td>{inr(y.startingCorpus)}</td>
                                            <td>+{inr(y.totalReturns)}</td>
                                            <td>-{inr(y.totalWithdrawals)}</td>
                                            <td style={{ fontWeight: 600 }}>{inr(y.endingCorpus)}</td>
                                            <td><span className={`badge badge-${y.corpusGrowing ? 'buy' : 'sell'}`}>{y.corpusGrowing ? 'Growing' : 'Shrinking'}</span></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                    <ExplainButton key={runId} type="SWP" inputs={inputs} result={{
                        ...result, monthlyBreakdown: undefined, corpusOverTimeChart: undefined, withdrawalOverTimeChart: undefined,
                    }} />
                </>
            )}
        </CalculatorPage>
    );
}
