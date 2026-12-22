import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import { Search, X, CornerDownLeft, Loader2 } from 'lucide-react';
import { marketApi } from '../../services/api';
import { POPULAR_STOCKS, stockPath, toTradingViewSymbol } from './marketConfig';
import './Markets.css';

const MIN_REMOTE_CHARS = 2;
const DEBOUNCE_MS = 300;

const filterPopular = (q) => {
    const needle = q.toLowerCase().replace(/\.(ns|bo)$/, '');
    return POPULAR_STOCKS.filter(s =>
        s.name.toLowerCase().includes(needle) || s.symbol.toLowerCase().split(':')[1].includes(needle));
};

/**
 * Search trigger + Ctrl/⌘+K command palette.
 * Empty → popular India + US stocks. 2+ chars → backend search (/market/search, Yahoo-backed),
 * falling back to the built-in list if the backend is unavailable. An explicit symbol
 * (NSE:ZOMATO, TCS.NS, AAPL…) can always be opened directly.
 */
export default function StockSearch() {
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [active, setActive] = useState(0);
    // result of the last backend search: { query, status: 'loading' | 'done' | 'error', results }
    const [remote, setRemote] = useState({ query: '', status: 'idle', results: [] });

    useEffect(() => {
        const onKey = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setOpen(o => !o);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const trimmed = query.trim();
    const wantsRemote = trimmed.length >= MIN_REMOTE_CHARS;

    // Debounced backend search; aborts the in-flight request when the query changes.
    useEffect(() => {
        if (!open || !wantsRemote) return undefined;
        const controller = new AbortController();
        const timer = setTimeout(async () => {
            setRemote({ query: trimmed, status: 'loading', results: [] });
            try {
                const res = await marketApi.search(trimmed, { limit: 12, signal: controller.signal });
                const body = res.data;
                if (!body?.success) throw new Error(body?.message || 'search failed');
                const results = body.data.map(r => ({
                    symbol: r.tradingViewSymbol,
                    name: r.name,
                    market: r.market,
                    exchange: r.exchange,
                    type: r.type,
                }));
                setRemote({ query: trimmed, status: 'done', results });
            } catch (err) {
                if (controller.signal.aborted) return;
                console.warn('Stock search unavailable, using built-in list:', err?.message);
                setRemote({ query: trimmed, status: 'error', results: [] });
            }
        }, DEBOUNCE_MS);
        return () => { clearTimeout(timer); controller.abort(); };
    }, [open, wantsRemote, trimmed]);

    const current = wantsRemote && remote.query === trimmed ? remote : null;
    const searching = wantsRemote && (!current || current.status === 'loading');

    const results = useMemo(() => {
        if (!trimmed) return POPULAR_STOCKS;
        if (current?.status === 'done') return current.results;
        return filterPopular(trimmed); // short query, still loading, or backend down
    }, [trimmed, current]);

    // Explicit symbols (with exchange prefix or .NS/.BO) go first; a bare word goes last.
    const typedSymbol = toTradingViewSymbol(query);
    const explicit = /[:.]/.test(trimmed);
    const direct = typedSymbol && !results.some(r => r.symbol === typedSymbol)
        ? { symbol: typedSymbol, name: `Open "${typedSymbol}"`, market: 'Direct' }
        : null;
    const items = direct ? (explicit ? [direct, ...results] : [...results, direct]) : results;
    const activeIndex = Math.min(active, Math.max(items.length - 1, 0));

    const heading = !trimmed
        ? `Popular stocks (${POPULAR_STOCKS.length})`
        : current?.status === 'error'
            ? `Search unavailable — showing built-in matches (${results.length})`
            : `Results (${results.length})`;

    const changeOpen = (next) => {
        setOpen(next);
        if (!next) { setQuery(''); setActive(0); }
    };

    const go = (symbol) => {
        changeOpen(false);
        navigate(stockPath(symbol));
    };

    const onKeyDown = (e) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); setActive(Math.min(activeIndex + 1, items.length - 1)); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(Math.max(activeIndex - 1, 0)); }
        else if (e.key === 'Enter' && items[activeIndex]) { e.preventDefault(); go(items[activeIndex].symbol); }
    };

    return (
        <Dialog.Root open={open} onOpenChange={changeOpen}>
            <Dialog.Trigger asChild>
                <button className="mkt-search-trigger" type="button" aria-label="Search stocks">
                    <Search size={15} />
                    <span>Search stocks</span>
                    <kbd>Ctrl K</kbd>
                </button>
            </Dialog.Trigger>
            <Dialog.Portal>
                <Dialog.Overlay className="mkt-search-overlay" />
                <Dialog.Content className="mkt-search-dialog" aria-describedby={undefined}>
                    <Dialog.Title className="sr-only">Search stocks</Dialog.Title>
                    <div className="mkt-search-input-row">
                        {searching ? <Loader2 size={18} className="mkt-spin" /> : <Search size={18} />}
                        <input
                            autoFocus
                            value={query}
                            onChange={(e) => { setQuery(e.target.value); setActive(0); }}
                            onKeyDown={onKeyDown}
                            placeholder="Reliance, TCS.NS, Apple…"
                            aria-label="Search any Indian or US stock"
                        />
                        <Dialog.Close className="mkt-search-close" aria-label="Close"><X size={18} /></Dialog.Close>
                    </div>
                    <div className="mkt-search-list">
                        <div className="mkt-search-heading">{searching ? 'Searching…' : heading}</div>
                        {items.map((s, i) => (
                            <button
                                key={`${s.market}-${s.symbol}`}
                                type="button"
                                className={`mkt-search-item ${i === activeIndex ? 'active' : ''}`}
                                onMouseEnter={() => setActive(i)}
                                onClick={() => go(s.symbol)}
                            >
                                <span className="mkt-search-name">{s.name}</span>
                                <span className="mkt-search-meta">
                                    {s.symbol}
                                    <span className={`mkt-tag mkt-tag-${s.market.toLowerCase()}`}>{s.exchange || s.market}</span>
                                    {s.type === 'ETF' && <span className="mkt-tag">ETF</span>}
                                    {i === activeIndex && <CornerDownLeft size={12} />}
                                </span>
                            </button>
                        ))}
                        {!items.length && !searching && (
                            <div className="mkt-search-empty">No matches. Type a full symbol like BSE:IRCTC or NASDAQ:PLTR.</div>
                        )}
                    </div>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
