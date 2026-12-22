import { useEffect, useState } from 'react';
import { TrendingUp, BarChart3, IndianRupee, Clock, Download } from 'lucide-react';
import { Doughnut } from 'react-chartjs-2';
import '../lib/charts';
import Header from '../components/Header';
import { analyticsApi } from '../services/api';
import { useToast } from '../hooks/useToast';
import { apiErrorMessage } from '../lib/errors';
import { downloadCsv } from '../lib/csv';
import { inr, inrSigned, isoDate, isoDateBefore, percent, percentSigned } from '../lib/format';

const YEARS = { '1Y': 1, '3Y': 3, '5Y': 5, ALL: null };
const COLORS = ['#0F172A', '#4B5563', '#9CA3AF', '#374151', '#6B7280', '#D1D5DB'];
const typeName = (t) => t?.replace('_', ' ');

const fetchRange = (range) => (YEARS[range]
    ? analyticsApi.getByDateRange(isoDateBefore({ years: YEARS[range] }), isoDate())
    : analyticsApi.getByUser());

export default function Analytics() {
    const toast = useToast();
    const [range, setRange] = useState('ALL');
    const [attempt, setAttempt] = useState(0);
    const [state, setState] = useState({ key: null, data: null, error: '' });
    const key = `${range}#${attempt}`;

    useEffect(() => {
        let cancelled = false;
        fetchRange(range)
            .then(res => { if (!cancelled) setState({ key, data: res.data.data, error: '' }); })
            .catch(err => {
                console.error(err);
                if (!cancelled) setState({ key, data: null, error: apiErrorMessage(err, 'Could not load your analytics.') });
            });
        return () => { cancelled = true; };
    }, [range, key]);

    const { data, error } = state;
    const loading = state.key !== key;
    const allTime = range === 'ALL';
    const assets = data?.assetWiseAnalytics || [];
    const performers = [...(data?.topGainers || []), ...(data?.topLosers || [])];

    const exportCsv = () => {
        if (!assets.length) { toast.info('There is nothing to export yet'); return; }
        downloadCsv(`asset_performance_${range}`, ['Type', 'Invested', 'Current value', 'Gain', 'Gain %'],
            assets.map(a => [typeName(a.assetType), a.invested, a.currentValue, a.gain, a.gainPercent]));
    };

    const header = (
        <Header title="Financial Analytics" subtitle="Portfolio performance and asset breakdown"
            actions={
                <div className="tab-group" role="group" aria-label="Period">
                    {Object.keys(YEARS).map(r => (
                        <button type="button" key={r} className={`tab-btn ${range === r ? 'active' : ''}`}
                            aria-pressed={range === r} onClick={() => setRange(r)}>{r}</button>
                    ))}
                </div>
            } />
    );

    if (!data) {
        return (
            <>
                {header}
                <div className="page-content">
                    {loading
                        ? <div className="loading-spinner"><div className="spinner"></div></div>
                        : <div className="notice" role="alert">{error}<button className="btn btn-secondary" onClick={() => setAttempt(a => a + 1)}>Try again</button></div>}
                </div>
            </>
        );
    }

    const stats = [
        { label: 'XIRR', value: percent(data.xirr), sub: 'Annualised, by cash-flow dates', icon: TrendingUp },
        { label: 'CAGR', value: percent(data.cagr), sub: data.investmentDurationDays < 365 ? 'Plain return: under 1 year' : 'Compounded growth', icon: BarChart3 },
        { label: 'Total Gain', value: inrSigned(data.totalGain), sub: `${percentSigned(data.totalGainPercent)} · ${inrSigned(data.realizedGain)} realised`, icon: IndianRupee },
        { label: allTime ? 'Days Invested' : 'Days in Period', value: (data.investmentDurationDays || 0).toLocaleString('en-IN'), sub: `${inr(data.totalDividendReceived)} dividends received`, icon: Clock },
    ];

    return (
        <>
            {header}
            <div className="page-content" style={{ opacity: loading ? 0.5 : 1 }} aria-busy={loading}>
                <div className="stats-grid">
                    {stats.map(s => (
                        <div className="stat-card" key={s.label}>
                            <div className="stat-header">
                                <span className="stat-label">{s.label}</span>
                                <div className="stat-icon" style={{ background: 'rgba(15, 23, 42, 0.08)', color: '#0F172A' }}><s.icon size={18} /></div>
                            </div>
                            <div className="stat-value">{s.value}</div>
                            <div className="stat-sub">{s.sub}</div>
                        </div>
                    ))}
                </div>

                <div className="two-col">
                    <div className="card">
                        <div className="card-header"><h3>Asset Allocation</h3></div>
                        <div className="chart-box">
                            {assets.length > 0 ? (
                                <Doughnut
                                    data={{
                                        labels: assets.map(a => typeName(a.assetType)),
                                        datasets: [{ data: assets.map(a => Number(a.allocation || 0)), backgroundColor: COLORS, borderWidth: 0, cutout: '72%' }],
                                    }}
                                    options={{
                                        responsive: true, maintainAspectRatio: false,
                                        plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${c.label}: ${percent(c.parsed, 1)}` } } },
                                    }} />
                            ) : <div className="empty-result" style={{ height: '100%', minHeight: 0 }}><p>No data</p></div>}
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 16 }}>
                            {assets.map((a, i) => (
                                <div key={a.assetType} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem' }}>
                                    <span style={{ width: 10, height: 10, borderRadius: '50%', background: COLORS[i % COLORS.length] }}></span>
                                    <span style={{ color: 'var(--text-secondary)' }}>{typeName(a.assetType)}</span>
                                    <strong>{percent(a.allocation, 1)}</strong>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="card">
                        <div className="card-header"><h3>Best and Worst Performers</h3></div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, marginTop: 8 }}>
                            {performers.length === 0 && <p className="empty-cell">No data</p>}
                            {performers.map(p => {
                                const pct = Number(p.gainPercent || 0);
                                const color = pct >= 0 ? '#059669' : '#DC2626';
                                return (
                                    <div key={p.assetSymbol}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                                            <span style={{ fontWeight: 500, fontSize: '0.9rem' }}>{p.assetName || p.assetSymbol}</span>
                                            <span style={{ fontWeight: 600, color, fontSize: '0.85rem' }}>{percentSigned(pct, 1)}</span>
                                        </div>
                                        <div className="progress-bar"><div className="progress-fill" style={{ width: `${Math.min(Math.abs(pct), 100)}%`, background: color }}></div></div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>

                <div className="card">
                    <div className="card-header">
                        <h3>Asset-wise Performance</h3>
                        <button type="button" className="btn btn-ghost" onClick={exportCsv}><Download size={14} /> CSV</button>
                    </div>
                    <div className="data-table-wrapper">
                        <table className="data-table stack">
                            <thead><tr><th>Type</th><th>Invested</th><th>Current</th><th>Gain</th><th>%</th></tr></thead>
                            <tbody>
                                {assets.length === 0 ? <tr><td colSpan="5" className="empty-cell">No data</td></tr> : assets.map((a, i) => (
                                    <tr key={a.assetType}>
                                        <td>
                                            <div className="asset-cell">
                                                <div className="asset-icon" style={{ background: COLORS[i % COLORS.length] }}><TrendingUp size={14} /></div>
                                                <span style={{ fontWeight: 500 }}>{typeName(a.assetType)}</span>
                                            </div>
                                        </td>
                                        <td data-label="Invested">{inr(a.invested)}</td>
                                        <td data-label="Current">{inr(a.currentValue)}</td>
                                        <td data-label="Gain" className={Number(a.gain) >= 0 ? 'gain-positive' : 'gain-negative'}>{inrSigned(a.gain)}</td>
                                        <td data-label="Return"><span className={`stat-badge ${Number(a.gainPercent) >= 0 ? 'positive' : 'negative'}`}>{percentSigned(a.gainPercent, 1)}</span></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    {!allTime && <p className="form-hint" style={{ marginTop: 12 }}>For a period, “Invested” is the value at its start plus what you bought during it.</p>}
                </div>
            </div>
        </>
    );
}
