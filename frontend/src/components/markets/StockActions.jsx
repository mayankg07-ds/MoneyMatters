import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Star } from 'lucide-react';
import { marketApi, watchlistApi } from '../../services/api';
import { useToast } from '../../hooks/useToast';

const errorMessage = (err, fallback) => err?.response?.data?.message || fallback;

/**
 * Watchlist toggle + "Add to Portfolio" for the stock page.
 * Render with key={symbol} so state resets when navigating between stocks.
 */
export default function StockActions({ symbol }) {
    const navigate = useNavigate();
    const toast = useToast();
    const [savedSymbols, setSavedSymbols] = useState(null); // user's watchlist symbols; null = still loading
    const [busy, setBusy] = useState(false);
    const [info, setInfo] = useState(null);                // resolved details from /market/resolve
    const [infoStatus, setInfoStatus] = useState('loading'); // loading | ok | failed

    useEffect(() => {
        let cancelled = false;
        marketApi.resolve(symbol)
            .then(res => { if (!cancelled) { setInfo(res.data.data); setInfoStatus('ok'); } })
            .catch(() => { if (!cancelled) setInfoStatus('failed'); });
        watchlistApi.list({ quotes: false })
            .then(res => {
                if (cancelled) return;
                const saved = (res.data.data || []).map(i => i.symbol);
                setSavedSymbols(saved);
            })
            .catch(() => { if (!cancelled) setSavedSymbols([]); });
        return () => { cancelled = true; };
    }, [symbol]);

    // the page symbol may be bare ("AAPL") while the saved one is resolved ("NASDAQ:AAPL")
    const savedSymbol = Array.isArray(savedSymbols)
        ? savedSymbols.find(s => s === symbol || s === info?.tradingViewSymbol)
        : undefined;
    const watching = Boolean(savedSymbol);
    const displayName = info?.name || symbol;

    const toggleWatchlist = async () => {
        setBusy(true);
        try {
            if (watching) {
                await watchlistApi.remove(savedSymbol);
                setSavedSymbols(list => list.filter(s => s !== savedSymbol));
                toast.success(`Removed ${displayName} from watchlist`);
            } else {
                const res = await watchlistApi.add(symbol);
                const added = res.data.data.symbol;
                setSavedSymbols(list => [...list, added]);
                toast.success(`Added ${displayName} to watchlist`);
            }
        } catch (err) {
            console.error(err);
            toast.error(errorMessage(err, 'Watchlist update failed — try again'));
        } finally {
            setBusy(false);
        }
    };

    const canAddToPortfolio = infoStatus === 'ok' && info?.market === 'India';
    const portfolioTitle = infoStatus === 'loading'
        ? 'Looking up this stock…'
        : infoStatus === 'failed'
            ? "Couldn't look up this stock right now"
            : info?.market !== 'India'
                ? "US holdings aren't supported in the portfolio yet"
                : 'Add this stock to your portfolio';

    const addToPortfolio = () => {
        const yahoo = info.yahooSymbol;
        navigate('/portfolio', {
            state: {
                prefill: {
                    assetType: info.type === 'ETF' ? 'ETF' : 'STOCK',
                    assetName: info.name,
                    assetSymbol: yahoo.replace(/\.(NS|BO)$/, ''),
                    exchange: yahoo.endsWith('.BO') ? 'BSE' : 'NSE',
                },
            },
        });
    };

    return (
        <div className="mkt-actions">
            <button
                type="button"
                className={`btn ${watching ? 'btn-secondary mkt-watching' : 'btn-secondary'}`}
                onClick={toggleWatchlist}
                disabled={busy || savedSymbols === null}
            >
                <Star size={15} className={watching ? 'mkt-star-on' : ''} fill={watching ? 'currentColor' : 'none'} />
                {watching ? 'In Watchlist' : 'Add to Watchlist'}
            </button>
            {/* span wrapper so the tooltip still shows while the button is disabled */}
            <span title={portfolioTitle}>
                <button type="button" className="btn btn-primary" onClick={addToPortfolio} disabled={!canAddToPortfolio}>
                    <Plus size={15} /> Add to Portfolio
                </button>
            </span>
        </div>
    );
}
