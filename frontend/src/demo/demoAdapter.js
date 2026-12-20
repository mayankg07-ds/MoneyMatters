import { AxiosError } from 'axios';
import { DEMO_STORE_KEY } from './demoMode';
import { buildSeedStore, buildSummary, buildAnalytics, deriveHolding, makeTx, KNOWN_PRICES } from './demoData';
import { POPULAR_STOCKS } from '../components/markets/marketConfig';

/**
 * Axios adapter used while demo mode is on (wired up in services/api.js).
 * - Portfolio, transactions, analytics, prices, market search and watchlist are served from a
 *   private sandbox in sessionStorage; edits work but vanish when the tab closes.
 * - Calculators are stateless, so they pass through to the real backend (public endpoints).
 * - AI endpoints answer with a "sign up to unlock" note.
 */

// ─── Sandbox store ───

function load() {
    try {
        const raw = sessionStorage.getItem(DEMO_STORE_KEY);
        if (raw) return JSON.parse(raw);
    } catch { /* corrupted — reseed */ }
    const seeded = buildSeedStore();
    save(seeded);
    return seeded;
}

function save(store) {
    sessionStorage.setItem(DEMO_STORE_KEY, JSON.stringify(store));
}

// ─── Helpers ───

const round2 = (n) => Math.round(n * 100) / 100;
const today = () => new Date().toISOString().slice(0, 10);

/** Stable pseudo-random number in [0, 1) derived from a string. */
function hash01(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return ((h >>> 0) % 10000) / 10000;
}

/** Current price for a new holding: a known demo price, else avg price ± a stable offset (−6%…+16%). */
function priceFor(symbol, avgBuyPrice) {
    const key = String(symbol || '').toUpperCase();
    if (KNOWN_PRICES[key]) return KNOWN_PRICES[key];
    return round2(avgBuyPrice * (0.94 + hash01(key) * 0.22));
}

const ok = (data, message = 'Success') => ({
    success: true, data, message: `${message} (demo)`, timestamp: new Date().toISOString(),
});

function fail(config, status, message) {
    const response = { data: { success: false, data: null, message }, status, statusText: message, headers: {}, config, request: {} };
    return new AxiosError(message, status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST, config, {}, response);
}

const parseBody = (config) => {
    if (!config.data) return {};
    if (typeof config.data === 'string') {
        try { return JSON.parse(config.data); } catch { return {}; }
    }
    return config.data;
};

// ─── Market helpers (search / resolve / watchlist quotes) ───

function toStock(tvSymbol) {
    const [prefix, code = prefix] = String(tvSymbol).toUpperCase().split(':');
    const known = POPULAR_STOCKS.find(s => s.symbol.toUpperCase() === `${prefix}:${code}` || s.symbol.toUpperCase().endsWith(`:${code}`));
    const market = known?.market || (['BSE', 'NSE'].includes(prefix) || !String(tvSymbol).includes(':') ? 'India' : 'US');
    const tradingViewSymbol = known?.symbol || (market === 'India' ? `BSE:${code}` : `${prefix}:${code}`);
    const name = known?.name || code;
    return {
        name,
        tradingViewSymbol,
        yahooSymbol: market === 'India' ? `${code}.NS` : code,
        exchange: market === 'India' ? 'NSE' : tradingViewSymbol.split(':')[0],
        market,
        type: /ETF|BEES/i.test(name + code) ? 'ETF' : 'Stock',
    };
}

function quoteFor(stock) {
    const code = stock.tradingViewSymbol.split(':')[1];
    const r = hash01(stock.tradingViewSymbol);
    const price = KNOWN_PRICES[code] ?? round2(stock.market === 'India' ? 150 + r * 4200 : 40 + r * 600);
    const changePercent = round2((hash01(code + today()) - 0.45) * 5);
    return { price, change: round2((price * changePercent) / 100), changePercent };
}

function watchItem(store, symbol, i, withQuote) {
    const s = toStock(symbol);
    const q = withQuote ? quoteFor(s) : { price: null, change: null, changePercent: null };
    return {
        id: i + 1, symbol: s.tradingViewSymbol, yahooSymbol: s.yahooSymbol, name: s.name, exchange: s.exchange,
        market: s.market, type: s.type, currency: s.market === 'India' ? 'INR' : 'USD', addedAt: new Date().toISOString(), ...q,
    };
}

// ─── Routes ───

const AI_NOTE = '🔒 **AI insights are available with a free account.**\n\nYou are exploring MoneyMatters in demo mode. Sign up (it takes under a minute) to get AI explanations of your calculator results and a personalised analysis of your own portfolio.';

function route(config, store) {
    const method = (config.method || 'get').toLowerCase();
    const url = String(config.url || '').split('?')[0].replace(/\/+$/, '');
    const params = config.params || {};
    const body = parseBody(config);
    let m;

    // Holdings
    if (method === 'get' && url === '/portfolio/holdings/user') return ok(store.holdings);
    if (method === 'get' && url === '/portfolio/holdings/user/summary') return ok(buildSummary(store.holdings));
    if (method === 'post' && url === '/portfolio/holdings/user/refresh-prices') {
        store.holdings = store.holdings.map(h => deriveHolding({ ...h, currentPrice: round2(h.currentPrice * (0.99 + Math.random() * 0.025)) }));
        save(store);
        return ok(store.holdings, 'Prices refreshed');
    }
    if (method === 'post' && url === '/portfolio/holdings') {
        const qty = Number(body.quantity), avg = Number(body.avgBuyPrice);
        if (!(qty > 0) || !(avg > 0)) throw 400;
        const h = deriveHolding({
            id: store.nextId++, userId: 'demo-user', assetType: body.assetType || 'STOCK', assetName: body.assetName,
            assetSymbol: String(body.assetSymbol || '').toUpperCase(), exchange: body.exchange || 'NSE',
            quantity: qty, avgBuyPrice: avg, currentPrice: priceFor(body.assetSymbol, avg), purchaseDate: body.purchaseDate || today(),
        });
        store.holdings.unshift(h);
        save(store);
        return ok(h, 'Holding created');
    }
    if ((m = url.match(/^\/portfolio\/holdings\/(\d+)(\/refresh-price)?$/))) {
        const id = Number(m[1]);
        const idx = store.holdings.findIndex(h => h.id === id);
        if (idx < 0) throw 404;
        if (method === 'get') return ok(store.holdings[idx]);
        if (method === 'delete') {
            store.holdings.splice(idx, 1);
            save(store);
            return ok(null, 'Holding deleted');
        }
        if (method === 'post' && m[2]) return ok(store.holdings[idx], 'Price refreshed');
        if (method === 'put') {
            const prev = store.holdings[idx];
            const avg = Number(body.avgBuyPrice ?? prev.avgBuyPrice);
            const symbolChanged = body.assetSymbol && body.assetSymbol.toUpperCase() !== prev.assetSymbol;
            store.holdings[idx] = deriveHolding({
                ...prev, ...body,
                assetSymbol: String(body.assetSymbol || prev.assetSymbol).toUpperCase(),
                quantity: Number(body.quantity ?? prev.quantity), avgBuyPrice: avg,
                currentPrice: symbolChanged ? priceFor(body.assetSymbol, avg) : prev.currentPrice,
            });
            save(store);
            return ok(store.holdings[idx], 'Holding updated');
        }
    }

    // Transactions
    if (method === 'get' && url === '/portfolio/transactions/user') {
        return ok([...store.transactions].sort((a, b) => b.transactionDate.localeCompare(a.transactionDate) || b.id - a.id));
    }
    if (method === 'get' && url === '/portfolio/transactions/user/date-range') {
        return ok(store.transactions.filter(t => (!params.startDate || t.transactionDate >= params.startDate) && (!params.endDate || t.transactionDate <= params.endDate)));
    }
    if (method === 'get' && (m = url.match(/^\/portfolio\/transactions\/user\/symbol\/([^/]+)$/))) {
        return ok(store.transactions.filter(t => t.assetSymbol === decodeURIComponent(m[1]).toUpperCase()));
    }
    if (method === 'post' && url === '/portfolio/transactions') return ok(recordTransaction(store, body), 'Transaction recorded');
    if (method === 'delete' && (m = url.match(/^\/portfolio\/transactions\/(\d+)$/))) {
        // Like the real backend, deleting does not reverse the holding change.
        store.transactions = store.transactions.filter(t => t.id !== Number(m[1]));
        save(store);
        return ok(null, 'Transaction deleted');
    }

    // Analytics
    if (method === 'get' && url.startsWith('/portfolio/analytics/user')) return ok(buildAnalytics(store.holdings, store.transactions));

    // Prices
    if (method === 'get' && (m = url.match(/^\/portfolio\/prices\/(current|details)\/([^/]+)$/))) {
        const sym = decodeURIComponent(m[2]).toUpperCase();
        const price = store.holdings.find(h => h.assetSymbol === sym)?.currentPrice ?? quoteFor(toStock(`BSE:${sym}`)).price;
        return ok(m[1] === 'current' ? price : { symbol: sym, ...quoteFor(toStock(`BSE:${sym}`)), price });
    }

    // Market search / resolve
    if (method === 'get' && url === '/market/search') {
        const q = String(params.q || '').toLowerCase().replace(/\.(ns|bo)$/, '');
        const hits = POPULAR_STOCKS
            .filter(s => s.name.toLowerCase().includes(q) || s.symbol.toLowerCase().split(':')[1].includes(q))
            .slice(0, Number(params.limit) || 10)
            .map(s => toStock(s.symbol));
        return ok(hits);
    }
    if (method === 'get' && url === '/market/resolve') return ok(toStock(params.symbol));

    // Watchlist
    if (url === '/watchlist') {
        if (method === 'get') return ok(store.watchlist.map((s, i) => watchItem(store, s, i, params.quotes !== false && params.quotes !== 'false')));
        if (method === 'post') {
            const sym = toStock(body.symbol).tradingViewSymbol;
            if (store.watchlist.includes(sym)) throw 409;
            store.watchlist.push(sym);
            save(store);
            return ok(watchItem(store, sym, store.watchlist.length - 1, true), 'Added to watchlist');
        }
        if (method === 'delete') {
            store.watchlist = store.watchlist.filter(s => s !== params.symbol);
            save(store);
            return ok(null, 'Removed from watchlist');
        }
    }

    // AI
    if (method === 'get' && url === '/ai/quota') return ok({ remainingRequests: 0, limit: 0 });
    if (url.startsWith('/ai/')) return ok({ explanation: AI_NOTE, remainingRequests: 0 });

    throw 404;
}

function recordTransaction(store, body) {
    const type = String(body.transactionType || 'BUY').toUpperCase();
    const symbol = String(body.assetSymbol || '').toUpperCase();
    const qty = Number(body.quantity), price = Number(body.pricePerUnit);
    if (!symbol || !(qty > 0) || !(price >= 0)) throw 400;

    let h = store.holdings.find(x => x.assetSymbol === symbol);
    const tx = {
        transactionType: type, assetType: body.assetType || h?.assetType || 'STOCK', assetName: body.assetName || h?.assetName || symbol,
        assetSymbol: symbol, exchange: body.exchange || 'NSE', quantity: qty, pricePerUnit: price,
        charges: Number(body.charges || 0), transactionDate: body.transactionDate || today(), notes: body.notes || '',
    };

    if (type === 'BUY') {
        if (h) {
            const newQty = h.quantity + qty;
            Object.assign(h, deriveHolding({ ...h, quantity: newQty, avgBuyPrice: round2((h.quantity * h.avgBuyPrice + qty * price) / newQty) }));
        } else {
            h = deriveHolding({
                id: store.nextId++, userId: 'demo-user', assetType: tx.assetType, assetName: tx.assetName, assetSymbol: symbol,
                exchange: tx.exchange, quantity: qty, avgBuyPrice: price, currentPrice: priceFor(symbol, price), purchaseDate: tx.transactionDate,
            });
            store.holdings.unshift(h);
        }
    } else if (type === 'SELL') {
        if (!h || h.quantity < qty) throw 400;
        tx.realizedGain = round2((price - h.avgBuyPrice) * qty);
        tx.realizedGainPercent = round2(((price - h.avgBuyPrice) / h.avgBuyPrice) * 100);
        const left = round2(h.quantity - qty);
        if (left <= 0) store.holdings = store.holdings.filter(x => x !== h);
        else Object.assign(h, deriveHolding({ ...h, quantity: left }));
    } else if ((type === 'BONUS' || type === 'SPLIT') && h) {
        const newQty = h.quantity + qty;
        Object.assign(h, deriveHolding({ ...h, quantity: newQty, avgBuyPrice: round2((h.quantity * h.avgBuyPrice) / newQty), currentPrice: type === 'SPLIT' ? round2((h.currentPrice * h.quantity) / newQty) : h.currentPrice }));
    }

    const saved = makeTx(store.nextId++, { ...tx, holdingId: h?.id ?? null });
    store.transactions.unshift(saved);
    save(store);
    return saved;
}

// ─── Adapter ───

const MESSAGES = { 400: 'Invalid request', 404: 'Not available in demo mode', 409: 'Already exists' };
const delay = (ms) => new Promise(r => setTimeout(r, ms));

export async function demoAdapter(config, realAdapter) {
    const url = String(config.url || '');
    if (url.startsWith('/calculators/')) return realAdapter(config);

    await delay(180 + Math.random() * 160); // feel like a network call
    try {
        const data = route(config, load());
        return { data, status: 200, statusText: 'OK', headers: { 'content-type': 'application/json' }, config, request: {} };
    } catch (e) {
        if (typeof e === 'number') throw fail(config, e, MESSAGES[e] || 'Error');
        throw e;
    }
}
