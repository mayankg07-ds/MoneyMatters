import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Building2, TrendingUp, Wallet, ArrowUpRight, Search, Plus, RefreshCw, Edit2, Trash2 } from 'lucide-react';
import Header from '../components/Header';
import Modal from '../components/Modal';
import AssetFields from '../components/AssetFields';
import Pagination from '../components/Pagination';
import { SortHeader, SortSelect } from '../components/Sortable';
import PortfolioAnalyser from '../components/ai/PortfolioAnalyser';
import { holdingsApi } from '../services/api';
import { useToast } from '../hooks/useToast';
import { useSort } from '../hooks/useSort';
import { apiErrorMessage } from '../lib/errors';
import { inr, inrSigned, isoDate, percentSigned } from '../lib/format';

const ASSET_TYPES = ['ALL', 'STOCK', 'MUTUAL_FUND', 'ETF', 'BOND', 'GOLD'];
const ICON_COLORS = ['#0F172A', '#374151', '#4B5563', '#6B7280', '#1E293B', '#9CA3AF'];
const PER_PAGE = 6;
const EMPTY_FORM = {
    assetType: 'STOCK', assetName: '', assetSymbol: '', exchange: 'NSE', quantity: '', avgBuyPrice: '', purchaseDate: '',
};
const COLUMNS = [
    ['assetSymbol', 'Symbol / Name'], ['quantity', 'Quantity'], ['avgBuyPrice', 'Avg Buy Price'],
    ['currentPrice', 'Current Price'], ['currentValue', 'Current Value'], ['unrealizedGain', 'Total Gain/Loss'],
];

const fetchPortfolio = async () => {
    const [holdings, summary] = await Promise.all([holdingsApi.getByUser(), holdingsApi.getSummary()]);
    return { holdings: holdings.data.data || [], summary: summary.data.data };
};

export default function Portfolio() {
    const toast = useToast();
    const navigate = useNavigate();
    const location = useLocation();
    // "Add to Portfolio" on a stock page navigates here with { state: { prefill } }
    const prefill = location.state?.prefill;
    const [modal, setModal] = useState(prefill ? { initial: prefill } : null); // { initial, holding? }
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [refreshing, setRefreshing] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState('ALL');
    const [page, setPage] = useState(1);

    // drop the prefill from history so a refresh / back doesn't reopen the modal
    useEffect(() => {
        if (location.state?.prefill) navigate(location.pathname, { replace: true, state: null });
    }, [location, navigate]);

    const load = useCallback(() => fetchPortfolio()
        .then(next => { setData(next); setError(''); })
        .catch(err => { console.error(err); setError(apiErrorMessage(err, 'Could not load your portfolio.')); }), []);

    useEffect(() => { load(); }, [load]);

    // Links to /portfolio#ai-analysis: wait until the table above has its final height
    const loaded = data !== null;
    useEffect(() => {
        if (loaded && location.hash === '#ai-analysis') {
            document.getElementById('ai-analysis')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }, [loaded, location.hash]);

    const filtered = useMemo(() => {
        const needle = searchTerm.trim().toLowerCase();
        return (data?.holdings || []).filter(h => (filterType === 'ALL' || h.assetType === filterType)
            && (h.assetName?.toLowerCase().includes(needle) || h.assetSymbol?.toLowerCase().includes(needle)));
    }, [data, searchTerm, filterType]);
    const sort = useSort(filtered);
    // Deleting the last row of the last page must not leave an empty page behind
    const current = Math.min(page, Math.max(1, Math.ceil(filtered.length / PER_PAGE)));
    const paged = sort.sorted.slice((current - 1) * PER_PAGE, current * PER_PAGE);

    const refreshPrices = async () => {
        setRefreshing(true);
        try {
            await holdingsApi.refreshAll();
            await load();
            toast.success('Prices refreshed');
        } catch (err) {
            console.error(err);
            toast.error(apiErrorMessage(err, 'Could not refresh prices'));
        }
        setRefreshing(false);
    };

    const remove = async (h) => {
        if (!window.confirm(`Delete ${h.assetSymbol}?\n\nAll its transactions are deleted too, including past sales and dividends. If you sold it, record a SELL transaction instead.`)) return;
        try {
            await holdingsApi.delete(h.id);
            toast.success(`${h.assetSymbol} deleted`);
            load();
        } catch (err) {
            console.error(err);
            toast.error(apiErrorMessage(err, 'Could not delete the holding'));
        }
    };

    const summary = data?.summary || {};
    const totalGain = summary.totalUnrealizedGain || 0;
    const gainPercent = summary.totalUnrealizedGainPercent || 0;
    const gainColor = totalGain >= 0 ? '#059669' : '#DC2626';

    return (
        <>
            <Header
                title="Portfolio Holdings"
                subtitle="Manage your asset allocation and performance"
                actions={
                    <button className="btn btn-secondary" onClick={refreshPrices} disabled={refreshing}>
                        <RefreshCw size={14} className={refreshing ? 'spin' : ''} /> {refreshing ? 'Refreshing…' : 'Refresh Prices'}
                    </button>
                }
            />
            <div className="page-content">
                {error && <div className="notice" role="alert">{error}<button className="btn btn-secondary" onClick={load}>Try again</button></div>}

                <div className={`stats-grid ${loaded ? "" : "is-loading"}`} aria-busy={!loaded}>
                    <div className="stat-card">
                        <div className="stat-header">
                            <span className="stat-label">Portfolio Value</span>
                            <div className="stat-icon" style={{ background: 'rgba(156, 163, 175, 0.12)', color: '#9CA3AF' }}><Building2 size={18} /></div>
                        </div>
                        <div className="stat-value">{inr(summary.totalCurrentValue)}</div>
                        <div className="stat-sub">{summary.totalHoldings || 0} holdings</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-header">
                            <span className="stat-label">Unrealised Gain</span>
                            <div className="stat-icon" style={{ background: totalGain >= 0 ? 'rgba(5, 150, 105, 0.12)' : 'rgba(220, 38, 38, 0.12)', color: gainColor }}><TrendingUp size={18} /></div>
                        </div>
                        <div className="stat-value" style={{ color: gainColor }}>{inrSigned(totalGain)}</div>
                        <div className="stat-sub">Since you bought</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-header">
                            <span className="stat-label">Invested Capital</span>
                            <div className="stat-icon" style={{ background: 'rgba(75, 85, 99, 0.12)', color: '#4B5563' }}><Wallet size={18} /></div>
                        </div>
                        <div className="stat-value">{inr(summary.totalInvested)}</div>
                        <div className="stat-sub">Including charges</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-header">
                            <span className="stat-label">Returns</span>
                            <div className="stat-icon" style={{ background: 'rgba(15, 23, 42, 0.12)', color: '#0F172A' }}><ArrowUpRight size={18} /></div>
                        </div>
                        <div className="stat-value">{percentSigned(gainPercent)}</div>
                        <div className="stat-sub">On current holdings</div>
                    </div>
                </div>

                <div className="filter-bar">
                    <div className="search-box">
                        <Search size={16} className="icon" />
                        <input type="search" aria-label="Search holdings" placeholder="Search holdings..." value={searchTerm}
                            onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }} />
                    </div>
                    <select className="select-field" aria-label="Asset type" style={{ width: 180 }} value={filterType}
                        onChange={(e) => { setFilterType(e.target.value); setPage(1); }}>
                        {ASSET_TYPES.map((t) => <option key={t} value={t}>{t === 'ALL' ? 'All Asset Types' : t.replace('_', ' ')}</option>)}
                    </select>
                    <SortSelect sort={sort} options={COLUMNS.slice(1)} />
                    <button className="btn btn-primary" onClick={() => setModal({ initial: {} })} id="add-holding-btn"><Plus size={16} /> Add Holding</button>
                </div>

                <div className="card">
                    {!loaded ? (
                        !error && <div className="loading-spinner"><div className="spinner"></div></div>
                    ) : (
                        <>
                            <div className="data-table-wrapper">
                                <table className="data-table stack" id="holdings-table">
                                    <thead>
                                        <tr>
                                            {COLUMNS.map(([col, label]) => <SortHeader key={col} sort={sort} col={col}>{label}</SortHeader>)}
                                            <th>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {paged.length === 0 ? (
                                            <tr><td colSpan="7" className="empty-cell">
                                                {data.holdings.length ? 'No holdings match your search.' : 'No holdings yet. Tap "Add Holding" to start.'}
                                            </td></tr>
                                        ) : paged.map((h, i) => (
                                            <tr key={h.id}>
                                                <td>
                                                    <div className="asset-cell">
                                                        <div className="asset-icon" style={{ background: ICON_COLORS[i % ICON_COLORS.length] }}>{h.assetSymbol?.[0]}</div>
                                                        <div className="asset-info">
                                                            <div className="asset-name">{h.assetSymbol}</div>
                                                            <div className="asset-sub">{h.assetName}</div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td data-label="Quantity">{Number(h.quantity).toLocaleString('en-IN', { maximumFractionDigits: 4 })}</td>
                                                <td data-label="Avg buy price">{inr(h.avgBuyPrice, 2)}</td>
                                                <td data-label="Current price">{inr(h.currentPrice, 2)}</td>
                                                <td data-label="Current value">{inr(h.currentValue)}</td>
                                                <td data-label="Gain/Loss">
                                                    <div className={h.unrealizedGain >= 0 ? 'gain-positive' : 'gain-negative'}>
                                                        {inrSigned(h.unrealizedGain)}
                                                        <div style={{ fontSize: '0.75rem' }}>{percentSigned(h.unrealizedGainPercent)}</div>
                                                    </div>
                                                </td>
                                                <td data-label="Actions">
                                                    <div style={{ display: 'flex', gap: 8 }}>
                                                        <button className="btn-icon" onClick={() => setModal({ initial: h, holding: h })} title="Edit" aria-label={`Edit ${h.assetSymbol}`}><Edit2 size={14} /></button>
                                                        <button className="btn-icon" onClick={() => remove(h)} title="Delete" aria-label={`Delete ${h.assetSymbol}`} style={{ borderColor: 'rgba(220, 38, 38, 0.3)', color: '#DC2626' }}><Trash2 size={14} /></button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <Pagination page={current} perPage={PER_PAGE} total={filtered.length} onChange={setPage} />
                        </>
                    )}
                </div>

                <PortfolioAnalyser />

                {modal && (
                    <HoldingModal {...modal} onClose={() => setModal(null)}
                        onSaved={() => { setModal(null); load(); }} />
                )}
            </div>
        </>
    );
}

function HoldingModal({ initial, holding, onClose, onSaved }) {
    const toast = useToast();
    const [form, setForm] = useState(() =>
        Object.fromEntries(Object.entries(EMPTY_FORM).map(([k, empty]) => [k, initial[k] ?? empty])));
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const change = (fields) => setForm(f => ({ ...f, ...fields }));

    const submit = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError('');
        const payload = {
            ...form, quantity: Number(form.quantity), avgBuyPrice: Number(form.avgBuyPrice), purchaseDate: form.purchaseDate || null,
        };
        try {
            await (holding ? holdingsApi.update(holding.id, payload) : holdingsApi.create(payload));
            toast.success(holding ? 'Holding updated' : 'Holding added');
            onSaved();
        } catch (err) {
            console.error(err);
            setError(apiErrorMessage(err, 'Could not save the holding'));
            setSaving(false);
        }
    };

    return (
        <Modal title={holding ? 'Edit Holding' : 'Add New Holding'} onClose={onClose}>
            <form onSubmit={submit}>
                <AssetFields form={form} onChange={change} />
                <div className="form-row">
                    <div className="input-group">
                        <label htmlFor="holding-qty">Quantity</label>
                        <input id="holding-qty" className="input-field" type="number" inputMode="decimal" step="any" min="0" placeholder="10" required
                            value={form.quantity} onChange={e => change({ quantity: e.target.value })} />
                    </div>
                    <div className="input-group">
                        <label htmlFor="holding-price">Avg Buy Price (₹)</label>
                        <input id="holding-price" className="input-field" type="number" inputMode="decimal" step="any" min="0" placeholder="2800.50" required
                            value={form.avgBuyPrice} onChange={e => change({ avgBuyPrice: e.target.value })} />
                    </div>
                </div>
                <div className="input-group">
                    <label htmlFor="holding-date">Purchase Date (today if empty)</label>
                    <input id="holding-date" className="input-field" type="date" max={isoDate()} value={form.purchaseDate}
                        onChange={e => change({ purchaseDate: e.target.value })} />
                </div>
                {error && <div className="form-error" role="alert">{error}</div>}
                <div className="btn-row">
                    <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
                    <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : holding ? 'Update Holding' : 'Add Holding'}</button>
                </div>
            </form>
        </Modal>
    );
}
