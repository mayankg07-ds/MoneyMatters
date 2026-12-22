import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Doughnut } from 'react-chartjs-2';
import CalculatorPage, { CalculatorButtons, EmptyResult } from '../../components/calculators/CalculatorPage';
import SliderField from '../../components/calculators/SliderField';
import ExplainButton from '../../components/ai/ExplainButton';
import { calculatorsApi } from '../../services/api';
import { useCalculator } from '../../hooks/useCalculator';
import { MONEY_DOUGHNUT } from '../../lib/charts';
import { inr, percent } from '../../lib/format';

const COLORS = ['#0F172A', '#4B5563', '#9CA3AF', '#374151', '#6B7280', '#D1D5DB'];
const DEFAULTS = [
    { name: 'Equity', value: '', target: 60 },
    { name: 'Debt', value: '', target: 25 },
    { name: 'Gold', value: '', target: 10 },
    { name: 'Cash', value: '', target: 5 },
];

export default function AssetAllocation() {
    const [assets, setAssets] = useState(DEFAULTS);
    const [fresh, setFresh] = useState('');
    const { result, inputs, error, loading, runId, calculate, clear } = useCalculator(calculatorsApi.assetAllocation);

    const update = (idx, field, value) => setAssets(list => list.map((a, i) => (i === idx ? { ...a, [field]: value } : a)));
    const totalTarget = assets.reduce((s, a) => s + a.target, 0);
    const totalValue = assets.reduce((s, a) => s + Number(a.value || 0), 0) + Number(fresh || 0);
    const names = assets.map(a => a.name.trim().toLowerCase());
    const problem = names.some(n => !n) ? 'Every asset class needs a name.'
        : new Set(names).size < names.length ? 'Two asset classes have the same name.'
            : Math.abs(totalTarget - 100) > 0.1 ? `Targets add up to ${totalTarget}%. They must add up to 100%.`
                : totalValue <= 0 ? 'Enter what you hold now, or an amount to invest.' : '';

    const run = () => calculate({
        currentHoldings: assets.map(a => ({ assetName: a.name.trim(), currentValue: Number(a.value || 0) })),
        targetAllocations: assets.map(a => ({ assetName: a.name.trim(), targetPercentage: a.target })),
        freshInvestment: Number(fresh || 0),
    });

    const analyses = result?.assetAnalyses || [];

    return (
        <CalculatorPage title="Asset Allocation" subtitle="Rebalance your portfolio across asset classes" form={
            <>
                <h3 style={{ marginBottom: 16 }}>What You Hold Now</h3>
                {assets.map((a, i) => (
                    <div key={i} className="item-row">
                        <input className="input-field" aria-label="Asset class" placeholder="Asset class" value={a.name} onChange={e => update(i, 'name', e.target.value)} />
                        <input className="input-field" aria-label={`${a.name || 'Asset'} value in rupees`} placeholder="Value (₹)" type="number" inputMode="decimal" min="0" value={a.value} onChange={e => update(i, 'value', e.target.value)} />
                        <button type="button" className="btn-icon" disabled={assets.length <= 2} aria-label={`Remove ${a.name || 'asset'}`}
                            onClick={() => setAssets(list => list.filter((_, n) => n !== i))}><Trash2 size={14} /></button>
                    </div>
                ))}
                <button type="button" className="btn btn-secondary" style={{ width: '100%', marginBottom: 24 }}
                    onClick={() => setAssets(list => [...list, { name: '', value: '', target: 0 }])}><Plus size={14} /> Add Asset Class</button>

                <div className="card-header" style={{ marginBottom: 12 }}>
                    <h3>Target Allocation</h3>
                    <span style={{ fontWeight: 600, color: totalTarget === 100 ? '#059669' : '#DC2626' }}>{totalTarget}%</span>
                </div>
                {assets.map((a, i) => (
                    <SliderField key={i} label={a.name || `Asset ${i + 1}`} value={a.target} onChange={v => update(i, 'target', v)} min={0} max={100} suffix="%" />
                ))}
                <div className="input-group">
                    <label htmlFor="fresh">Fresh Investment (₹)</label>
                    <input id="fresh" className="input-field" type="number" inputMode="decimal" min="0" placeholder="0" value={fresh} onChange={e => setFresh(e.target.value)} />
                </div>
                {problem && <p className="form-hint">{problem}</p>}
                <CalculatorButtons label="Rebalance Portfolio" busyLabel="Calculating..." loading={loading} disabled={Boolean(problem)} error={error}
                    onCalculate={run} onReset={() => { setAssets(DEFAULTS); setFresh(''); clear(); }} />
            </>
        }>
            {!result ? <EmptyResult icon="⚖️">Set your holdings and targets, then tap Rebalance</EmptyResult> : (
                <>
                    <div className="calc-result-hero">
                        <div className="hero-label">Total Portfolio Value</div>
                        <div className="hero-value">{inr(result.totalPortfolioValue)}</div>
                        <div className="hero-sub">{result.balanced ? 'Your portfolio is balanced' : 'Rebalancing recommended'}</div>
                    </div>
                    <div className="two-col">
                        <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
                            <h3>Target Mix</h3>
                            <div style={{ width: 200, height: 200 }}>
                                <Doughnut options={MONEY_DOUGHNUT} data={{
                                    labels: analyses.map(a => a.assetName),
                                    datasets: [{ data: analyses.map(a => a.targetValue), backgroundColor: COLORS, borderWidth: 0, cutout: '70%' }],
                                }} />
                            </div>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                            {analyses.map((a, i) => (
                                <div className="result-card" key={a.assetName} style={{ padding: '12px 16px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                                        <span><span style={{ color: COLORS[i % COLORS.length] }}>●</span> {a.assetName}</span>
                                        <strong>{inr(a.targetValue)}</strong>
                                    </div>
                                    <div className="result-sub">Now {percent(a.currentPercentage, 1)} → target {percent(a.targetPercentage, 1)}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="card">
                        <div className="card-header"><h3>Rebalancing Actions</h3></div>
                        <div className="data-table-wrapper">
                            <table className="data-table stack">
                                <thead><tr><th>Asset</th><th>Action</th><th>Amount</th><th>Recommendation</th></tr></thead>
                                <tbody>
                                    {(result.rebalancingActions || []).map(a => (
                                        <tr key={a.assetName}>
                                            <td style={{ fontWeight: 600 }}>{a.assetName}</td>
                                            <td data-label="Action"><span className={`badge badge-${a.action?.toLowerCase()}`}>{a.action}</span></td>
                                            <td data-label="Amount" className={a.action === 'BUY' ? 'gain-positive' : a.action === 'SELL' ? 'gain-negative' : ''}>{inr(a.amount)}</td>
                                            <td style={{ color: 'var(--text-secondary)' }}>{a.recommendation}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                    <ExplainButton key={runId} type="ASSET_ALLOCATION" inputs={inputs} result={result} />
                </>
            )}
        </CalculatorPage>
    );
}
