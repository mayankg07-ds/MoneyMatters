/**
 * Seed data for demo mode: a realistic Indian portfolio built from a trade history,
 * so holdings, transactions and analytics all agree with each other.
 */
import { byDate, replay, round2 } from './demoLedger';
import { isoDate, isoDateBefore } from '../lib/format';

// [symbol, name, assetType, exchange, currentPrice, lots: [date, qty, price][]]
const SEED = [
    ['RELIANCE', 'Reliance Industries', 'STOCK', 'NSE', 3120, [['2024-01-15', 25, 2380], ['2024-09-10', 15, 2455]]],
    ['TCS', 'Tata Consultancy Services', 'STOCK', 'NSE', 4310, [['2024-02-20', 10, 3350], ['2025-03-05', 5, 3560]]],
    ['HDFCBANK', 'HDFC Bank', 'STOCK', 'NSE', 1965, [['2024-03-12', 50, 1540]]],
    ['INFY', 'Infosys', 'STOCK', 'NSE', 1890, [['2024-05-08', 20, 1435], ['2025-06-18', 15, 1540]]],
    ['ICICIBANK', 'ICICI Bank', 'STOCK', 'NSE', 1420, [['2024-04-02', 60, 960]]],
    ['TATAMOTORS', 'Tata Motors', 'STOCK', 'NSE', 714.8, [['2024-08-22', 80, 820]]],
    ['ASIANPAINT', 'Asian Paints', 'STOCK', 'NSE', 2781.5, [['2024-10-14', 12, 3150]]],
    ['NIFTYBEES', 'Nippon India ETF Nifty 50 BeES', 'ETF', 'NSE', 292, [['2024-01-05', 150, 208], ['2025-01-06', 150, 222]]],
    ['PPFAS', 'Parag Parikh Flexi Cap Fund', 'MUTUAL_FUND', 'NSE', 96.4, [['2024-01-10', 450.5, 56.4], ['2025-01-10', 400, 70.1]]],
    ['GOLD', 'Gold', 'GOLD', 'NONE', 9850, [['2024-06-01', 20, 5900]]],
];

// Closed position (bought then fully sold) + dividends, for a richer ledger
const EXTRA_TX = [
    ['ITC', 'ITC Ltd', 'STOCK', 'BUY', '2024-02-01', 200, 405, 'Long-term pick'],
    ['ITC', 'ITC Ltd', 'STOCK', 'SELL', '2025-07-15', 200, 478, 'Booked profit'],
    ['RELIANCE', 'Reliance Industries', 'STOCK', 'DIVIDEND', '2025-08-20', 40, 10, 'Final dividend'],
    ['TCS', 'Tata Consultancy Services', 'STOCK', 'DIVIDEND', '2025-10-17', 15, 28, 'Interim dividend'],
    ['HDFCBANK', 'HDFC Bank', 'STOCK', 'DIVIDEND', '2025-06-12', 50, 22, 'Final dividend'],
    ['INFY', 'Infosys', 'STOCK', 'DIVIDEND', '2025-10-30', 35, 23, 'Interim dividend'],
];

export const KNOWN_PRICES = Object.fromEntries(SEED.map(s => [s[0], s[4]]));

/** Recompute derived fields (value, gain, %) from quantity, cost and current price. */
export function deriveHolding(h) {
    const currentValue = round2(h.quantity * h.currentPrice);
    const unrealizedGain = round2(currentValue - h.totalInvested);
    const unrealizedGainPercent = h.totalInvested ? round2((unrealizedGain / h.totalInvested) * 100) : 0;
    return { ...h, currentValue, unrealizedGain, unrealizedGainPercent, lastUpdated: new Date().toISOString() };
}

/**
 * Rebuilds one symbol's holding from its transactions, like the backend's PortfolioLedgerService.
 * Throws a DemoError, before changing anything, if the history would be impossible.
 * `details` (name, type, exchange, price) is only needed for a symbol that is not held yet.
 */
export function rebuildHolding(store, symbol, transactions, details) {
    const ledger = transactions.filter(t => t.assetSymbol === symbol);
    const position = replay(ledger);
    const old = store.holdings.find(h => h.assetSymbol === symbol);
    store.transactions = transactions.map(t => {
        const sale = t.assetSymbol === symbol && position.disposals[t.id];
        return sale ? { ...t, realizedGain: sale.gain, realizedGainPercent: sale.gainPercent } : t;
    });
    if (position.quantity <= 0) {
        store.holdings = store.holdings.filter(h => h !== old);
        return null;
    }
    const holding = deriveHolding({
        ...(old || { id: store.nextId++, userId: 'demo-user', assetSymbol: symbol }), ...details,
        quantity: position.quantity, avgBuyPrice: position.avgBuyPrice,
        totalInvested: position.totalInvested, purchaseDate: position.firstPurchaseDate,
    });
    if (old) store.holdings = store.holdings.map(h => (h === old ? holding : h));
    else store.holdings = [holding, ...store.holdings];
    return holding;
}

export function buildSeedStore() {
    const store = {
        nextId: 1, holdings: [], transactions: [],
        watchlist: ['BSE:RELIANCE', 'BSE:TITAN', 'BSE:BAJFINANCE', 'NASDAQ:AAPL', 'NASDAQ:NVDA'],
    };
    const add = (t) => store.transactions.push(makeTx(store.nextId++, t));

    SEED.forEach(([assetSymbol, assetName, assetType, , , lots]) =>
        lots.forEach(([transactionDate, quantity, pricePerUnit]) =>
            add({ transactionType: 'BUY', assetType, assetName, assetSymbol, quantity, pricePerUnit, transactionDate, notes: '' })));
    EXTRA_TX.forEach(([assetSymbol, assetName, assetType, transactionType, transactionDate, quantity, pricePerUnit, notes]) =>
        add({ transactionType, assetType, assetName, assetSymbol, quantity, pricePerUnit, transactionDate, notes }));

    [...SEED].reverse().forEach(([symbol, assetName, assetType, exchange, currentPrice]) =>
        rebuildHolding(store, symbol, store.transactions, { assetName, assetType, exchange, currentPrice }));
    rebuildHolding(store, 'ITC', store.transactions); // fully sold: only fills in the realised gain
    return store;
}

export function makeTx(id, t) {
    const totalAmount = round2(t.quantity * t.pricePerUnit);
    const charges = t.charges ?? (['BUY', 'SELL'].includes(t.transactionType) ? round2(Math.min(totalAmount * 0.001, 20)) : 0);
    const netAmount = t.transactionType === 'BUY' ? round2(totalAmount + charges) : round2(totalAmount - charges);
    return {
        id, userId: 'demo-user', realizedGain: null, realizedGainPercent: null,
        ...t, totalAmount, charges, netAmount,
    };
}

// ─── Analytics (mirrors PortfolioAnalyticsResponse) ───

const DAY = 86400000;

function xirr(flows) {
    // flows: [{ amount, date: Date }] — Newton-Raphson, returns annual rate as a fraction
    if (flows.length < 2) return 0;
    const t0 = flows[0].date.getTime();
    const years = flows.map(f => (f.date.getTime() - t0) / (365 * DAY));
    let rate = 0.1;
    for (let i = 0; i < 100; i++) {
        let f = 0, df = 0;
        flows.forEach((c, k) => {
            const d = Math.pow(1 + rate, years[k]);
            f += c.amount / d;
            df -= (years[k] * c.amount) / (d * (1 + rate));
        });
        if (Math.abs(df) < 1e-10) break;
        const next = rate - f / df;
        if (!Number.isFinite(next) || next <= -0.99) break;
        if (Math.abs(next - rate) < 1e-7) return next;
        rate = next;
    }
    return rate;
}

export function buildSummary(holdings) {
    const totalInvested = round2(holdings.reduce((s, h) => s + h.totalInvested, 0));
    const totalCurrentValue = round2(holdings.reduce((s, h) => s + h.currentValue, 0));
    const totalUnrealizedGain = round2(totalCurrentValue - totalInvested);
    return {
        userId: 'demo-user',
        totalInvested,
        totalCurrentValue,
        totalUnrealizedGain,
        totalUnrealizedGainPercent: totalInvested ? round2((totalUnrealizedGain / totalInvested) * 100) : 0,
        totalHoldings: holdings.length,
        holdings,
        assetTypeBreakdown: byAssetType(holdings, totalCurrentValue).map(a => ({
            assetType: a.assetType, totalInvested: a.invested, currentValue: a.currentValue, allocation: a.allocation, count: a.count,
        })),
    };
}

function byAssetType(holdings, totalValue) {
    const groups = {};
    holdings.forEach(h => {
        const g = groups[h.assetType] ||= { assetType: h.assetType, invested: 0, currentValue: 0, gain: 0, count: 0 };
        g.invested += h.totalInvested;
        g.currentValue += h.currentValue;
        g.gain += h.unrealizedGain;
        g.count += 1;
    });
    return Object.values(groups).map(g => {
        return {
            ...g,
            invested: round2(g.invested),
            currentValue: round2(g.currentValue),
            gain: round2(g.gain),
            gainPercent: g.invested ? round2((g.gain / g.invested) * 100) : 0,
            allocation: totalValue ? round2((g.currentValue / totalValue) * 100) : 0,
        };
    }).sort((a, b) => b.currentValue - a.currentValue);
}

const ofType = (transactions, type) => transactions.filter(t => t.transactionType === type);
const net = (transactions, type) => ofType(transactions, type).reduce((s, t) => s + t.netAmount, 0);
const pctOf = (part, whole) => (whole > 0 ? round2((part / whole) * 100) : 0);
const symbolsOf = (transactions) => [...new Set(transactions.map(t => t.assetSymbol))];

const cashFlows = (transactions) => [...transactions].sort(byDate)
    .filter(t => ['BUY', 'SELL', 'DIVIDEND'].includes(t.transactionType))
    .map(t => ({ amount: t.transactionType === 'BUY' ? -t.netAmount : t.netAmount, date: new Date(t.transactionDate) }));

const xirrPercent = (flows) => {
    const real = flows.filter(f => f.amount !== 0);
    const usable = real.some(f => f.amount < 0) && real.some(f => f.amount > 0)
        && new Set(real.map(f => f.date.getTime())).size > 1;
    return usable ? round2(xirr(real) * 100) : 0;
};

/** Annualised return; under one year it is the plain return, as on the backend. */
const annualised = (cost, gain, days) => {
    if (!(cost > 0)) return 0;
    if (days < 365) return pctOf(gain, cost);
    return round2((Math.pow(Math.max(0, cost + gain) / cost, 365 / days) - 1) * 100);
};

const daysBetween = (from, to) => Math.round((new Date(to) - new Date(from)) / DAY);

const top = (performers, gainers) => performers
    .filter(p => (gainers ? p.gainPercent > 0 : p.gainPercent < 0))
    .sort((a, b) => (gainers ? b.gainPercent - a.gainPercent : a.gainPercent - b.gainPercent))
    .slice(0, 5);

const performer = (t, invested, currentValue, gain) => ({
    assetSymbol: t.assetSymbol, assetName: t.assetName, assetType: t.assetType,
    invested: round2(invested), currentValue: round2(currentValue), gain: round2(gain), gainPercent: pctOf(gain, invested),
});

export function buildAnalytics({ holdings, transactions }) {
    const summary = buildSummary(holdings);
    const sales = symbolsOf(transactions)
        .flatMap(s => Object.values(replay(transactions.filter(t => t.assetSymbol === s)).disposals));
    const realizedGain = round2(sales.reduce((s, d) => s + d.gain, 0));
    const totalCost = summary.totalInvested + sales.reduce((s, d) => s + d.costBasis, 0);
    const totalGain = round2(summary.totalUnrealizedGain + realizedGain);
    const totalDividendReceived = round2(net(transactions, 'DIVIDEND'));

    const sorted = [...transactions].sort(byDate);
    const first = ofType(sorted, 'BUY')[0]?.transactionDate || null;
    const days = first ? daysBetween(first, isoDate()) : 0;
    const performers = holdings.map(h => performer(h, h.totalInvested, h.currentValue, h.unrealizedGain));

    return {
        totalInvested: summary.totalInvested,
        currentValue: summary.totalCurrentValue,
        totalGain,
        totalGainPercent: pctOf(totalGain, totalCost),
        realizedGain,
        unrealizedGain: summary.totalUnrealizedGain,
        xirr: xirrPercent([...cashFlows(transactions), { amount: summary.totalCurrentValue, date: new Date() }]),
        absoluteReturn: summary.totalUnrealizedGainPercent,
        cagr: annualised(totalCost, totalGain + totalDividendReceived, days),
        firstInvestmentDate: first,
        lastTransactionDate: sorted.at(-1)?.transactionDate || null,
        investmentDurationDays: days,
        investmentDurationYears: round2(days / 365),
        assetWiseAnalytics: byAssetType(holdings, summary.totalCurrentValue),
        topGainers: top(performers, true),
        topLosers: top(performers, false),
        totalDividendReceived,
    };
}

// ─── History: the demo has no price feed, so prices run in a straight line between trades and today ───

function valueOn(store, symbol, date) {
    const ledger = store.transactions.filter(t => t.assetSymbol === symbol).sort(byDate);
    const position = replay(ledger.filter(t => t.transactionDate <= date));
    if (!(position.quantity > 0)) return { invested: 0, value: 0 };

    const points = ledger.filter(t => ['BUY', 'SELL'].includes(t.transactionType)).map(t => [t.transactionDate, t.pricePerUnit]);
    const holding = store.holdings.find(h => h.assetSymbol === symbol);
    if (holding) points.push([isoDate(), holding.currentPrice]);
    const after = points.findIndex(p => p[0] > date);
    let price = points.at(-1)[1];
    if (after > 0) {
        const [d0, p0] = points[after - 1], [d1, p1] = points[after];
        price = p0 + (p1 - p0) * (daysBetween(d0, date) / daysBetween(d0, d1));
    }
    return { invested: position.totalInvested, value: position.quantity * price };
}

export function buildHistory(store, startDate) {
    const first = [...store.transactions].sort(byDate)[0]?.transactionDate;
    if (!first) return { points: [], symbolsValuedAtCost: [] };
    const from = !startDate || startDate < first ? first : startDate;
    const days = daysBetween(from, isoDate());
    const steps = Math.min(days, 60);
    const symbols = symbolsOf(store.transactions);
    const points = Array.from({ length: steps + 1 }, (_, i) => {
        const date = isoDateBefore({ days: days - (steps ? Math.floor((days * i) / steps) : 0) });
        const values = symbols.map(s => valueOn(store, s, date));
        return {
            date,
            invested: round2(values.reduce((s, v) => s + v.invested, 0)),
            value: round2(values.reduce((s, v) => s + v.value, 0)),
        };
    });
    return { points, symbolsValuedAtCost: [] };
}

export function buildRangeAnalytics(store, startDate, endDate) {
    const dayBefore = isoDate(new Date(new Date(`${startDate}T12:00:00`).getTime() - DAY));
    let opening = 0, closing = 0, realizedGain = 0;
    const performers = [], inRange = [];

    symbolsOf(store.transactions).forEach(symbol => {
        const ledger = store.transactions.filter(t => t.assetSymbol === symbol);
        const trades = ledger.filter(t => t.transactionDate >= startDate && t.transactionDate <= endDate);
        const open = valueOn(store, symbol, dayBefore).value;
        const close = valueOn(store, symbol, endDate).value;
        if (!trades.length && !open && !close) return;
        opening += open;
        closing += close;
        inRange.push(...trades);
        realizedGain += Object.values(replay(ledger).disposals)
            .filter(d => d.date >= startDate && d.date <= endDate).reduce((s, d) => s + d.gain, 0);
        const put = open + net(trades, 'BUY');
        performers.push(performer(ledger[0], put, close, close + net(trades, 'SELL') - put));
    });

    const put = opening + net(inRange, 'BUY');
    const totalGain = closing + net(inRange, 'SELL') - put;
    const dividends = net(inRange, 'DIVIDEND');
    const sorted = [...inRange].sort(byDate);
    const from = opening > 0 ? dayBefore : (sorted[0]?.transactionDate || startDate);
    const days = daysBetween(from, endDate);

    return {
        totalInvested: round2(put), currentValue: round2(closing),
        totalGain: round2(totalGain), totalGainPercent: pctOf(totalGain, put),
        realizedGain: round2(realizedGain), unrealizedGain: round2(totalGain - realizedGain),
        xirr: xirrPercent([{ amount: -opening, date: new Date(dayBefore) }, ...cashFlows(inRange), { amount: closing, date: new Date(endDate) }]),
        absoluteReturn: pctOf(totalGain, put),
        cagr: annualised(put, totalGain + dividends, days),
        firstInvestmentDate: from, lastTransactionDate: sorted.at(-1)?.transactionDate || null,
        investmentDurationDays: days, investmentDurationYears: round2(days / 365),
        assetWiseAnalytics: byAssetType(performers.map(p => ({ ...p, totalInvested: p.invested, unrealizedGain: p.gain })), closing),
        topGainers: top(performers, true), topLosers: top(performers, false),
        totalDividendReceived: round2(dividends),
    };
}
