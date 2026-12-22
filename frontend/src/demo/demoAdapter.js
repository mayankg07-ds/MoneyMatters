import { AxiosError } from 'axios';
import { DEMO_STORE_KEY } from './demoMode';
import {
    buildSeedStore, buildSummary, buildAnalytics, buildRangeAnalytics, buildHistory,
    deriveHolding, rebuildHolding, makeTx, KNOWN_PRICES,
} from './demoData';
import { byDate, DemoError, round2 } from './demoLedger';
import { isoDate } from '../lib/format';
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

const today = () => isoDate();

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
        const symbol = symbolOf(body);
        if (store.holdings.some(h => h.assetSymbol === symbol)) {
            throw new DemoError(409, `You already hold ${symbol}. Record a BUY transaction to add more.`);
        }
        recordTransaction(store, {
            ...body, transactionType: 'BUY', pricePerUnit: body.avgBuyPrice, charges: 0,
            transactionDate: body.purchaseDate || today(), notes: 'Initial holding creation',
        });
        return ok(store.holdings.find(h => h.assetSymbol === symbol), 'Holding created');
    }
    if ((m = url.match(/^\/portfolio\/holdings\/(\d+)(\/refresh-price)?$/))) {
        const holding = store.holdings.find(h => h.id === Number(m[1]));
        if (!holding) throw new DemoError(404, 'Holding not found');
        if (method === 'get') return ok(holding);
        if (method === 'post' && m[2]) return ok(holding, 'Price refreshed');
        if (method === 'put') return ok(updateHolding(store, holding, body), 'Holding updated');
        if (method === 'delete') {
            store.holdings = store.holdings.filter(h => h !== holding);
            store.transactions = store.transactions.filter(t => t.assetSymbol !== holding.assetSymbol);
            save(store);
            return ok(null, 'Holding deleted');
        }
    }

    // Transactions
    const newestFirst = () => [...store.transactions].sort((a, b) => byDate(b, a));
    if (method === 'get' && url === '/portfolio/transactions/user') return ok(newestFirst());
    if (method === 'get' && url === '/portfolio/transactions/user/date-range') {
        return ok(newestFirst().filter(t => (!params.startDate || t.transactionDate >= params.startDate) && (!params.endDate || t.transactionDate <= params.endDate)));
    }
    if (method === 'get' && (m = url.match(/^\/portfolio\/transactions\/user\/symbol\/([^/]+)$/))) {
        return ok(newestFirst().filter(t => t.assetSymbol === decodeURIComponent(m[1]).toUpperCase()));
    }
    if (method === 'post' && url === '/portfolio/transactions') return ok(recordTransaction(store, body), 'Transaction recorded');
    if (method === 'delete' && (m = url.match(/^\/portfolio\/transactions\/(\d+)$/))) {
        deleteTransaction(store, Number(m[1]));
        return ok(null, 'Transaction deleted');
    }

    // Analytics
    if (method === 'get' && url === '/portfolio/analytics/user') return ok(buildAnalytics(store));
    if (method === 'get' && url === '/portfolio/analytics/user/date-range') return ok(buildRangeAnalytics(store, params.startDate, params.endDate));
    if (method === 'get' && url === '/portfolio/analytics/user/history') return ok(buildHistory(store, params.startDate));

    // Prices
    if (method === 'get' && (m = url.match(/^\/portfolio\/prices\/(current|details)\/([^/]+)$/))) {
        const sym = decodeURIComponent(m[2]).toUpperCase();
        const price = store.holdings.find(h => h.assetSymbol === sym)?.currentPrice ?? quoteFor(toStock(`BSE:${sym}`)).price;
        return ok(m[1] === 'current' ? { symbol: sym, price } : { symbol: sym, ...quoteFor(toStock(`BSE:${sym}`)), price });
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
    if (method === 'get' && url === '/ai/quota') return ok({ remaining: 0 });
    if (url.startsWith('/ai/')) return ok({ explanation: AI_NOTE, remainingRequests: null });

    throw 404;
}

const symbolOf = (body) => String(body.assetSymbol || '').trim().toUpperCase();

function recordTransaction(store, body) {
    const type = String(body.transactionType || 'BUY').toUpperCase();
    const symbol = symbolOf(body);
    const quantity = Number(body.quantity), price = Number(body.pricePerUnit);
    const free = type === 'BONUS' || type === 'SPLIT';
    if (!symbol) throw new DemoError(400, 'Asset symbol required');
    if (!(quantity > 0)) throw new DemoError(400, 'Quantity must be positive');
    if (!(price > 0 || (free && price === 0))) throw new DemoError(400, 'Price per unit must be positive');
    if ((body.transactionDate || today()) > today()) throw new DemoError(400, 'Transaction date cannot be in the future');

    const before = store.holdings.find(h => h.assetSymbol === symbol);
    const tx = makeTx(store.nextId++, {
        transactionType: type, assetType: body.assetType || 'STOCK', assetName: body.assetName || symbol, assetSymbol: symbol,
        quantity, pricePerUnit: price, charges: Number(body.charges || 0),
        transactionDate: body.transactionDate || today(), notes: body.notes || '',
    });
    const holding = rebuildHolding(store, symbol, [...store.transactions, tx], before ? undefined : {
        assetName: tx.assetName, assetType: tx.assetType, exchange: body.exchange || 'NSE', currentPrice: priceFor(symbol, price),
    });
    if (free) scalePrice(store, holding, before);
    save(store);
    return store.transactions.find(t => t.id === tx.id);
}

function deleteTransaction(store, id) {
    const tx = store.transactions.find(t => t.id === id);
    if (!tx) throw new DemoError(404, 'Transaction not found');
    const before = store.holdings.find(h => h.assetSymbol === tx.assetSymbol);
    let holding;
    try {
        holding = rebuildHolding(store, tx.assetSymbol, store.transactions.filter(t => t !== tx), before ? undefined : {
            assetName: tx.assetName, assetType: tx.assetType, exchange: 'NSE', currentPrice: priceFor(tx.assetSymbol, tx.pricePerUnit),
        });
    } catch (e) {
        if (!(e instanceof DemoError)) throw e;
        throw new DemoError(409, `This ${tx.transactionType} cannot be deleted because later ${tx.assetSymbol} transactions depend on it. Delete those first.`);
    }
    if (tx.transactionType === 'BONUS' || tx.transactionType === 'SPLIT') scalePrice(store, holding, before);
    save(store);
}

/** The market price moves with a bonus or split, so the position keeps its value. */
function scalePrice(store, holding, before) {
    if (!holding || !before) return;
    const currentPrice = round2((before.currentPrice * before.quantity) / holding.quantity);
    store.holdings = store.holdings.map(h => (h === holding ? deriveHolding({ ...h, currentPrice }) : h));
}

function updateHolding(store, holding, body) {
    const symbol = symbolOf(body) || holding.assetSymbol;
    const quantity = Number(body.quantity), price = Number(body.avgBuyPrice);
    const date = body.purchaseDate || holding.purchaseDate;
    const ledger = store.transactions.filter(t => t.assetSymbol === holding.assetSymbol);
    const trades = ledger.filter(t => t.transactionType !== 'DIVIDEND');
    if (!(quantity > 0) || !(price > 0)) throw new DemoError(400, 'Quantity and price must be positive');

    const changed = quantity !== holding.quantity || price !== holding.avgBuyPrice || date !== holding.purchaseDate;
    if (changed && trades.length !== 1) {
        throw new DemoError(409, `Quantity, price and date come from this holding's ${trades.length} transactions. Add or delete a transaction to change them.`);
    }
    const renamed = symbol !== holding.assetSymbol;
    if (renamed && store.transactions.some(t => t.assetSymbol === symbol)) {
        throw new DemoError(409, `You already have transactions for ${symbol}`);
    }

    const details = { assetSymbol: symbol, assetName: body.assetName || holding.assetName, assetType: body.assetType || holding.assetType };
    const transactions = store.transactions.map(t => {
        if (!ledger.includes(t)) return t;
        const edited = { ...t, ...details };
        return changed && t === trades[0]
            ? makeTx(t.id, { ...edited, quantity, pricePerUnit: price, transactionDate: date }) : edited;
    });
    store.holdings = store.holdings.map(h => (h === holding ? { ...h, assetSymbol: symbol } : h));
    const updated = rebuildHolding(store, symbol, transactions, {
        ...details, exchange: body.exchange || holding.exchange,
        currentPrice: renamed ? priceFor(symbol, price) : holding.currentPrice,
    });
    save(store);
    return updated;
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
        if (e instanceof DemoError) throw fail(config, e.status, e.message);
        throw e;
    }
}
