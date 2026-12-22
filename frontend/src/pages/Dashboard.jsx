import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Wallet, TrendingUp, ArrowUpRight, Percent, RefreshCw, Plus } from 'lucide-react';
import { useAppUser } from '../demo/demoMode';
import Header from '../components/Header';
import PerformanceChart from '../components/PerformanceChart';
import { holdingsApi, transactionsApi, analyticsApi } from '../services/api';
import { apiErrorMessage } from '../lib/errors';
import { inr, inrSigned, percent, percentSigned, shortDate } from '../lib/format';

const ICON_COLORS = ['#0F172A', '#374151', '#4B5563', '#6B7280', '#1E293B', '#9CA3AF'];

const fetchDashboard = async () => {
    const [summary, transactions, analytics] = await Promise.all([
        holdingsApi.getSummary(), transactionsApi.getByUser(), analyticsApi.getByUser(),
    ]);
    return { summary: summary.data.data, transactions: transactions.data.data || [], analytics: analytics.data.data };
};

export default function Dashboard() {
    const navigate = useNavigate();
    const { user } = useAppUser();
    const firstName = user?.firstName || user?.fullName?.split(' ')[0] || user?.username || '';
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const [version, setVersion] = useState(0); // bumped by Refresh, so the chart reloads too

    const load = useCallback(() => fetchDashboard()
        .then(next => { setData(next); setError(''); })
        .catch(err => { console.error(err); setError(apiErrorMessage(err, 'Could not load your dashboard.')); })
        .finally(() => setLoading(false)), []);

    useEffect(() => { load(); }, [load]);

    const refresh = async () => {
        setLoading(true);
        await load();
        setVersion(v => v + 1);
    };

    if (!data) {
        return (
            <>
                <Header title="Dashboard" />
                <div className="page-content">
                    {loading
                        ? <div className="loading-spinner"><div className="spinner"></div></div>
                        : <div className="notice" role="alert">{error}<button className="btn btn-secondary" onClick={refresh}>Try again</button></div>}
                </div>
            </>
        );
    }

    const { summary, transactions, analytics } = data;
    const totalGain = summary.totalUnrealizedGain || 0;
    const gainColor = totalGain >= 0 ? '#059669' : '#DC2626';
    const holdings = [...(summary.holdings || [])].sort((a, b) => b.currentValue - a.currentValue).slice(0, 5);

    return (
        <>
            <Header
                title={firstName ? `Welcome back, ${firstName}!` : 'Welcome back!'}
                subtitle="Here's what's happening with your portfolio today."
                actions={
                    <>
                        <button className="btn btn-secondary" onClick={refresh} disabled={loading}>
                            <RefreshCw size={14} className={loading ? 'spin' : ''} /> Refresh
                        </button>
                        {/* Portfolio opens its Add Holding modal when handed a prefill */}
                        <button className="btn btn-primary" onClick={() => navigate('/portfolio', { state: { prefill: {} } })}>
                            <Plus size={14} /> Add Holding
                        </button>
                    </>
                }
            />
            <div className="page-content">
                {error && <div className="notice" role="alert">{error}</div>}
                <div className="stats-grid">
                    <div className="stat-card">
                        <div className="stat-header">
                            <span className="stat-label">Total Invested</span>
                            <div className="stat-icon" style={{ background: 'rgba(156, 163, 175, 0.12)', color: '#9CA3AF' }}><Wallet size={18} /></div>
                        </div>
                        <div className="stat-value">{inr(summary.totalInvested)}</div>
                        <div className="stat-sub">In {summary.totalHoldings || 0} current holdings</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-header">
                            <span className="stat-label">Current Value</span>
                            <div className="stat-icon" style={{ background: 'rgba(15, 23, 42, 0.12)', color: '#0F172A' }}><TrendingUp size={18} /></div>
                        </div>
                        <div className="stat-value">{inr(summary.totalCurrentValue)}</div>
                        <div className="stat-sub">At the latest prices</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-header">
                            <span className="stat-label">Unrealised Gain</span>
                            <div className="stat-icon" style={{ background: totalGain >= 0 ? 'rgba(5, 150, 105, 0.12)' : 'rgba(220, 38, 38, 0.12)', color: gainColor }}><ArrowUpRight size={18} /></div>
                        </div>
                        <div className="stat-value" style={{ color: gainColor }}>{inrSigned(totalGain)}</div>
                        <div className="stat-sub">{percentSigned(summary.totalUnrealizedGainPercent)} on current holdings</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-header">
                            <span className="stat-label">XIRR</span>
                            <div className="stat-icon" style={{ background: 'rgba(107, 114, 128, 0.12)', color: '#6B7280' }}><Percent size={18} /></div>
                        </div>
                        <div className="stat-value">{percent(analytics.xirr)}</div>
                        <div className="stat-sub">Annualised return</div>
                    </div>
                </div>

                <PerformanceChart key={version} />

                <div className="two-col">
                    <div className="card">
                        <div className="card-header">
                            <h3>Top Holdings</h3>
                            <Link to="/portfolio" className="btn btn-ghost">View All →</Link>
                        </div>
                        <div className="data-table-wrapper">
                            <table className="data-table stack">
                                <thead><tr><th>Asset</th><th>Invested</th><th>Current</th><th>Gain/Loss</th></tr></thead>
                                <tbody>
                                    {holdings.length === 0 ? (
                                        <tr><td colSpan="4" className="empty-cell">No holdings yet. Add your first investment!</td></tr>
                                    ) : holdings.map((h, i) => (
                                        <tr key={h.id}>
                                            <td>
                                                <div className="asset-cell">
                                                    <div className="asset-icon" style={{ background: ICON_COLORS[i % ICON_COLORS.length] }}>{h.assetSymbol?.[0] || '?'}</div>
                                                    <div className="asset-info">
                                                        <div className="asset-name">{h.assetName}</div>
                                                        <div className="asset-sub">{h.assetSymbol} • {h.assetType?.replace('_', ' ')}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td data-label="Invested">{inr(h.totalInvested)}</td>
                                            <td data-label="Current">{inr(h.currentValue)}</td>
                                            <td data-label="Gain/Loss" className={h.unrealizedGain >= 0 ? 'gain-positive' : 'gain-negative'}>{inrSigned(h.unrealizedGain)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="card">
                        <div className="card-header">
                            <h3>Recent Transactions</h3>
                            <Link to="/transactions" className="btn btn-ghost">View All →</Link>
                        </div>
                        <div className="data-table-wrapper">
                            <table className="data-table stack">
                                <thead><tr><th>Date</th><th>Asset</th><th>Type</th><th>Amount</th></tr></thead>
                                <tbody>
                                    {transactions.length === 0 ? (
                                        <tr><td colSpan="4" className="empty-cell">No transactions yet.</td></tr>
                                    ) : transactions.slice(0, 5).map(tx => (
                                        <tr key={tx.id}>
                                            <td data-label="Date">{shortDate(tx.transactionDate)}</td>
                                            <td data-label="Asset">{tx.assetName || tx.assetSymbol}</td>
                                            <td data-label="Type"><span className={`badge badge-${tx.transactionType?.toLowerCase()}`}>{tx.transactionType}</span></td>
                                            <td data-label="Amount" style={{ fontWeight: 600 }}>{inr(tx.netAmount)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                <div className="promo-banner">
                    <div>
                        <h3>Get a second opinion on your portfolio</h3>
                        <p>AI reviews your holdings for concentration, risk and fundamentals.</p>
                    </div>
                    <Link to="/portfolio#ai-analysis" className="btn">Analyse my portfolio</Link>
                </div>
            </div>
        </>
    );
}
