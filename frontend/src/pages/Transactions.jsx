import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Plus, Download, Wallet, TrendingUp, IndianRupee, Trash2 } from 'lucide-react';
import Header from '../components/Header';
import Modal from '../components/Modal';
import AssetFields from '../components/AssetFields';
import Pagination from '../components/Pagination';
import { SortHeader, SortSelect } from '../components/Sortable';
import { transactionsApi } from '../services/api';
import { useToast } from '../hooks/useToast';
import { useSort } from '../hooks/useSort';
import { apiErrorMessage } from '../lib/errors';
import { downloadCsv } from '../lib/csv';
import { inr, inrSigned, isoDate, shortDate } from '../lib/format';

const TYPES = [['BUY', 'Buy'], ['SELL', 'Sell'], ['DIVIDEND', 'Dividend'], ['BONUS', 'Bonus'], ['SPLIT', 'Split']];
const HINTS = {
    BONUS: 'Quantity is the number of free shares you received. For a 1:1 bonus on 10 shares, enter 10.',
    SPLIT: 'Quantity is the number of shares added. If 10 shares became 50, enter 40.',
    DIVIDEND: 'Enter the shares you held and the dividend per share.',
};
const PER_PAGE = 8;
const sumOf = (txs, type, field) => txs.filter(t => t.transactionType === type).reduce((s, t) => s + Number(t[field] || 0), 0);

export default function Transactions() {
    const toast = useToast();
    const [txs, setTxs] = useState(null);
    const [error, setError] = useState('');
    const [filters, setFilters] = useState({ search: '', type: 'ALL', from: '', to: '' });
    const [page, setPage] = useState(1);
    const [showModal, setShowModal] = useState(false);

    const load = useCallback(() => transactionsApi.getByUser()
        .then(res => { setTxs(res.data.data || []); setError(''); })
        .catch(err => { console.error(err); setError(apiErrorMessage(err, 'Could not load your transactions.')); }), []);

    useEffect(() => { load(); }, [load]);

    const filter = (change) => { setFilters(f => ({ ...f, ...change })); setPage(1); };

    const filtered = useMemo(() => {
        const needle = filters.search.trim().toLowerCase();
        return (txs || []).filter(t => (filters.type === 'ALL' || t.transactionType === filters.type)
            && (!filters.from || t.transactionDate >= filters.from)
            && (!filters.to || t.transactionDate <= filters.to)
            && ((t.assetName || '').toLowerCase().includes(needle) || (t.assetSymbol || '').toLowerCase().includes(needle)));
    }, [txs, filters]);
    const sort = useSort(filtered);
    const current = Math.min(page, Math.max(1, Math.ceil(filtered.length / PER_PAGE)));
    const paged = sort.sorted.slice((current - 1) * PER_PAGE, current * PER_PAGE);

    const exportCsv = () => {
        if (!filtered.length) { toast.info('There are no transactions to export'); return; }
        downloadCsv('transactions',
            ['Date', 'Type', 'Symbol', 'Name', 'Quantity', 'Price', 'Charges', 'Net amount', 'Realised gain', 'Notes'],
            sort.sorted.map(t => [t.transactionDate, t.transactionType, t.assetSymbol, t.assetName, t.quantity, t.pricePerUnit,
                t.charges || 0, t.netAmount, t.realizedGain ?? '', t.notes]));
        toast.success(`Exported ${filtered.length} transactions`);
    };

    const remove = async (tx) => {
        if (!window.confirm(`Delete this ${tx.transactionType} of ${tx.assetSymbol}?\n\nYour holding is recalculated as if it never happened.`)) return;
        try {
            await transactionsApi.delete(tx.id);
            toast.success('Transaction deleted');
            load();
        } catch (err) {
            console.error(err);
            toast.error(apiErrorMessage(err, 'Could not delete the transaction'));
        }
    };

    const all = txs || [];
    const realized = sumOf(all, 'SELL', 'realizedGain');

    return (
        <>
            <Header title="Transaction History" subtitle="Complete record of your trades" />
            <div className="page-content">
                {error && <div className="notice" role="alert">{error}<button className="btn btn-secondary" onClick={load}>Try again</button></div>}

                <div className={`stats-grid ${txs ? "" : "is-loading"}`} aria-busy={!txs}>
                    <div className="stat-card">
                        <div className="stat-header"><span className="stat-label">Total Bought</span><div className="stat-icon" style={{ background: 'rgba(15, 23, 42, 0.12)', color: '#0F172A' }}><Wallet size={18} /></div></div>
                        <div className="stat-value">{inr(sumOf(all, 'BUY', 'netAmount'))}</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-header"><span className="stat-label">Total Sold</span><div className="stat-icon" style={{ background: 'rgba(220, 38, 38, 0.12)', color: '#DC2626' }}><TrendingUp size={18} /></div></div>
                        <div className="stat-value">{inr(sumOf(all, 'SELL', 'netAmount'))}</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-header"><span className="stat-label">Realised Gain</span><div className="stat-icon" style={{ background: 'rgba(5, 150, 105, 0.12)', color: '#059669' }}><IndianRupee size={18} /></div></div>
                        <div className="stat-value" style={{ color: realized < 0 ? '#DC2626' : realized > 0 ? '#059669' : undefined }}>{inrSigned(realized)}</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-header"><span className="stat-label">Dividends</span><div className="stat-icon" style={{ background: 'rgba(156, 163, 175, 0.12)', color: '#9CA3AF' }}><IndianRupee size={18} /></div></div>
                        <div className="stat-value">{inr(sumOf(all, 'DIVIDEND', 'netAmount'))}</div>
                    </div>
                </div>

                <div className="filter-bar">
                    <div className="search-box"><Search size={16} className="icon" /><input type="search" aria-label="Search transactions" placeholder="Search transactions..." value={filters.search} onChange={e => filter({ search: e.target.value })} /></div>
                    <input type="date" className="input-field" style={{ width: 150 }} aria-label="From date" title="From date" max={filters.to || undefined} value={filters.from} onChange={e => filter({ from: e.target.value })} />
                    <input type="date" className="input-field" style={{ width: 150 }} aria-label="To date" title="To date" min={filters.from || undefined} value={filters.to} onChange={e => filter({ to: e.target.value })} />
                    <select className="select-field" style={{ width: 150 }} aria-label="Transaction type" value={filters.type} onChange={e => filter({ type: e.target.value })}>
                        <option value="ALL">All Types</option>
                        {TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                    <SortSelect sort={sort} options={[['transactionDate', 'Date'], ['netAmount', 'Amount'], ['quantity', 'Quantity']]} />
                    <button className="btn btn-secondary" onClick={exportCsv} style={{ gridColumn: '1 / -1' }}><Download size={14} /> Export</button>
                    <button className="btn btn-primary" onClick={() => setShowModal(true)} id="add-tx-btn"><Plus size={16} /> New Transaction</button>
                </div>

                <div className="card">
                    {!txs ? (
                        !error && <div className="loading-spinner"><div className="spinner"></div></div>
                    ) : (
                        <>
                            <div className="data-table-wrapper">
                                <table className="data-table stack" id="transactions-table">
                                    <thead><tr>
                                        <SortHeader sort={sort} col="assetSymbol">Asset</SortHeader>
                                        <SortHeader sort={sort} col="transactionDate">Date</SortHeader>
                                        <SortHeader sort={sort} col="transactionType">Type</SortHeader>
                                        <SortHeader sort={sort} col="quantity">Qty</SortHeader>
                                        <SortHeader sort={sort} col="pricePerUnit">Price</SortHeader>
                                        <th>Charges</th>
                                        <SortHeader sort={sort} col="netAmount">Net Amount</SortHeader>
                                        <SortHeader sort={sort} col="realizedGain">Realised</SortHeader>
                                        <th><span className="sr-only">Actions</span></th>
                                    </tr></thead>
                                    <tbody>
                                        {paged.length === 0 ? (
                                            <tr><td colSpan="9" className="empty-cell">{all.length ? 'No transactions match your filters.' : 'No transactions yet.'}</td></tr>
                                        ) : paged.map(tx => (
                                            <tr key={tx.id}>
                                                <td><div className="asset-info"><div className="asset-name">{tx.assetSymbol}</div><div className="asset-sub">{tx.assetName}</div></div></td>
                                                <td data-label="Date" style={{ whiteSpace: 'nowrap' }}>{shortDate(tx.transactionDate)}</td>
                                                <td data-label="Type"><span className={`badge badge-${tx.transactionType?.toLowerCase()}`}>{tx.transactionType}</span></td>
                                                <td data-label="Quantity">{Number(tx.quantity).toLocaleString('en-IN', { maximumFractionDigits: 4 })}</td>
                                                <td data-label="Price">{inr(tx.pricePerUnit, 2)}</td>
                                                <td data-label="Charges">{inr(tx.charges, 2)}</td>
                                                <td data-label="Net amount" style={{ fontWeight: 600 }}>{inr(tx.netAmount, 2)}</td>
                                                <td data-label="Realised gain" className={tx.realizedGain == null ? '' : tx.realizedGain >= 0 ? 'gain-positive' : 'gain-negative'}>
                                                    {tx.realizedGain == null ? '–' : inrSigned(tx.realizedGain)}
                                                </td>
                                                <td data-label="Delete">
                                                    <button className="btn-icon" onClick={() => remove(tx)} title="Delete" aria-label={`Delete ${tx.transactionType} of ${tx.assetSymbol}`} style={{ borderColor: 'rgba(220, 38, 38, 0.3)', color: '#DC2626' }}><Trash2 size={14} /></button>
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

                {showModal && <TransactionModal onClose={() => setShowModal(false)} onSaved={() => { setShowModal(false); load(); }} />}
            </div>
        </>
    );
}

function TransactionModal({ onClose, onSaved }) {
    const toast = useToast();
    const [form, setForm] = useState(() => ({
        transactionType: 'BUY', assetType: 'STOCK', assetName: '', assetSymbol: '', exchange: 'NSE',
        quantity: '', pricePerUnit: '', charges: '', transactionDate: isoDate(), notes: '',
    }));
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const change = (fields) => setForm(f => ({ ...f, ...fields }));
    const free = form.transactionType === 'BONUS' || form.transactionType === 'SPLIT'; // no money changes hands

    const submit = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError('');
        try {
            await transactionsApi.record({
                ...form, quantity: Number(form.quantity),
                pricePerUnit: free ? 0 : Number(form.pricePerUnit), charges: free ? 0 : Number(form.charges || 0),
            });
            toast.success('Transaction recorded');
            onSaved();
        } catch (err) {
            console.error(err);
            setError(apiErrorMessage(err, 'Could not record the transaction'));
            setSaving(false);
        }
    };

    return (
        <Modal title="New Transaction" onClose={onClose}>
            <form onSubmit={submit}>
                <div className="input-group">
                    <label htmlFor="tx-type">Type</label>
                    <select id="tx-type" className="select-field" value={form.transactionType} onChange={e => change({ transactionType: e.target.value })}>
                        {TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                    {HINTS[form.transactionType] && <p className="form-hint" style={{ marginTop: 6 }}>{HINTS[form.transactionType]}</p>}
                </div>
                <AssetFields form={form} onChange={change} />
                <div className={free ? '' : 'form-row-3'}>
                    <div className="input-group"><label htmlFor="tx-qty">Quantity</label><input id="tx-qty" className="input-field" type="number" inputMode="decimal" step="any" min="0" value={form.quantity} onChange={e => change({ quantity: e.target.value })} required /></div>
                    {!free && <>
                        <div className="input-group"><label htmlFor="tx-price">Price (₹)</label><input id="tx-price" className="input-field" type="number" inputMode="decimal" step="any" min="0" value={form.pricePerUnit} onChange={e => change({ pricePerUnit: e.target.value })} required /></div>
                        <div className="input-group"><label htmlFor="tx-charges">Charges (₹)</label><input id="tx-charges" className="input-field" type="number" inputMode="decimal" step="any" min="0" placeholder="0" value={form.charges} onChange={e => change({ charges: e.target.value })} /></div>
                    </>}
                </div>
                <div className="input-group"><label htmlFor="tx-date">Date</label><input id="tx-date" className="input-field" type="date" max={isoDate()} value={form.transactionDate} onChange={e => change({ transactionDate: e.target.value })} required /></div>
                <div className="input-group"><label htmlFor="tx-notes">Notes</label><input id="tx-notes" className="input-field" maxLength={500} value={form.notes} onChange={e => change({ notes: e.target.value })} /></div>
                {error && <div className="form-error" role="alert">{error}</div>}
                <div className="btn-row">
                    <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
                    <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Record'}</button>
                </div>
            </form>
        </Modal>
    );
}
