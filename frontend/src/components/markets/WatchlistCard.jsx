import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, Star, X } from 'lucide-react';
import { watchlistApi } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { stockPath } from './marketConfig';

const money = (value, currency) => value == null
    ? '—'
    : new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency }).format(value);

const pct = (v) => (v == null ? '' : `${v > 0 ? '+' : ''}${Number(v).toFixed(2)}%`);

/** "My Watchlist" card for the Markets page: live quotes, open on click, remove with ×. */
export default function WatchlistCard() {
    const navigate = useNavigate();
    const toast = useToast();
    const [items, setItems] = useState([]);
    const [status, setStatus] = useState('loading'); // loading | ready | error
    const [refreshing, setRefreshing] = useState(false);

    // fetch + apply; returns a canceller so a stale response can't overwrite newer state
    const fetchInto = useCallback(() => {
        let cancelled = false;
        const done = watchlistApi.list()
            .then(res => { if (!cancelled) { setItems(res.data.data || []); setStatus('ready'); } })
            .catch(e => { if (!cancelled) { console.error(e); setStatus('error'); } });
        return { done, cancel: () => { cancelled = true; } };
    }, []);

    useEffect(() => {
        const { cancel } = fetchInto();
        return cancel;
    }, [fetchInto]);

    const load = async () => {
        setRefreshing(true);
        await fetchInto().done;
        setRefreshing(false);
    };

    const remove = async (e, item) => {
        e.stopPropagation();
        setItems(list => list.filter(i => i.symbol !== item.symbol));
        try {
            await watchlistApi.remove(item.symbol);
            toast.success(`Removed ${item.name} from watchlist`);
        } catch (err) {
            console.error(err);
            toast.error('Could not remove — try again');
            load();
        }
    };

    return (
        <section className="tv-card mkt-watchlist">
            <div className="tv-card-header">
                <h3><Star size={16} className="mkt-star-on" /> My Watchlist {status === 'ready' && <span className="mkt-count">{items.length}</span>}</h3>
                <button type="button" className="mkt-icon-btn" onClick={load} disabled={refreshing} title="Refresh prices">
                    <RefreshCw size={15} className={refreshing ? 'mkt-spin' : ''} />
                </button>
            </div>

            {status === 'loading' && <div className="mkt-wl-empty">Loading your watchlist…</div>}
            {status === 'error' && <div className="mkt-wl-empty">Couldn't load your watchlist. <button type="button" className="mkt-link" onClick={load}>Retry</button></div>}
            {status === 'ready' && !items.length && (
                <div className="mkt-wl-empty">Your watchlist is empty. Search a stock (Ctrl K) and tap <Star size={13} /> on its page to follow it here.</div>
            )}

            {status === 'ready' && items.length > 0 && (
                <div className="mkt-wl-grid">
                    {items.map(item => {
                        const dir = item.changePercent == null ? '' : item.changePercent >= 0 ? 'up' : 'down';
                        return (
                            <div
                                key={item.symbol}
                                role="link"
                                tabIndex={0}
                                className="mkt-wl-row"
                                onClick={() => navigate(stockPath(item.symbol))}
                                onKeyDown={(e) => { if (e.key === 'Enter') navigate(stockPath(item.symbol)); }}
                            >
                                <div className="mkt-wl-main">
                                    <span className="mkt-wl-name" title={item.name}>{item.name}</span>
                                    <span className="mkt-search-meta">
                                        {item.symbol}
                                        <span className={`mkt-tag mkt-tag-${(item.market || '').toLowerCase()}`}>{item.exchange}</span>
                                    </span>
                                </div>
                                <div className="mkt-wl-quote">
                                    <span className="mkt-wl-price">{money(item.price, item.currency)}</span>
                                    <span className={`mkt-wl-change ${dir}`}>
                                        {item.change == null ? 'price unavailable' : `${item.change > 0 ? '+' : ''}${Number(item.change).toFixed(2)} (${pct(item.changePercent)})`}
                                    </span>
                                </div>
                                <button type="button" className="mkt-icon-btn mkt-wl-remove" title="Remove" aria-label={`Remove ${item.name}`} onClick={(e) => remove(e, item)}>
                                    <X size={14} />
                                </button>
                            </div>
                        );
                    })}
                </div>
            )}
        </section>
    );
}
