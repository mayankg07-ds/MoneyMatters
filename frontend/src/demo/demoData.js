/**
 * Seed data for demo mode: a realistic Indian portfolio built from a trade history,
 * so holdings, transactions and analytics all agree with each other.
 */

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

const round2 = (n) => Math.round(n * 100) / 100;

/** Recompute derived fields (value, gain, %) from quantity/avg/current price. */
export function deriveHolding(h) {
    const totalInvested = round2(h.quantity * h.avgBuyPrice);
    const currentValue = round2(h.quantity * h.currentPrice);
    const unrealizedGain = round2(currentValue - totalInvested);
    const unrealizedGainPercent = totalInvested ? round2((unrealizedGain / totalInvested) * 100) : 0;
    return { ...h, totalInvested, currentValue, unrealizedGain, unrealizedGainPercent, lastUpdated: new Date().toISOString() };
}

export function buildSeedStore() {
    let id = 1;
    const holdings = [];
    const transactions = [];

    SEED.forEach(([symbol, name, assetType, exchange, currentPrice, lots]) => {
        const holdingId = id++;
        const qty = lots.reduce((s, l) => s + l[1], 0);
        const cost = lots.reduce((s, l) => s + l[1] * l[2], 0);
        holdings.push(deriveHolding({
            id: holdingId, userId: 'demo-user', assetType, assetName: name, assetSymbol: symbol, exchange,
            quantity: qty, avgBuyPrice: round2(cost / qty), currentPrice, purchaseDate: lots[0][0],
        }));
        lots.forEach(([date, q, price]) => {
            transactions.push(makeTx(id++, { holdingId, transactionType: 'BUY', assetType, assetName: name, assetSymbol: symbol, exchange, quantity: q, pricePerUnit: price, transactionDate: date, notes: '' }));
        });
    });

    let itcBuy = 0;
    EXTRA_TX.forEach(([symbol, name, assetType, type, date, q, price, notes]) => {
        const tx = { holdingId: holdings.find(h => h.assetSymbol === symbol)?.id ?? null, transactionType: type, assetType, assetName: name, assetSymbol: symbol, exchange: 'NSE', quantity: q, pricePerUnit: price, transactionDate: date, notes };
        if (symbol === 'ITC' && type === 'BUY') itcBuy = price;
        if (type === 'SELL') {
            tx.realizedGain = round2((price - itcBuy) * q);
            tx.realizedGainPercent = round2(((price - itcBuy) / itcBuy) * 100);
        }
        transactions.push(makeTx(id++, tx));
    });

    const watchlist = ['BSE:RELIANCE', 'BSE:TITAN', 'BSE:BAJFINANCE', 'NASDAQ:AAPL', 'NASDAQ:NVDA'];

    return { nextId: id, holdings, transactions, watchlist };
}

export function makeTx(id, t) {
    const totalAmount = round2(t.quantity * t.pricePerUnit);
    const charges = t.charges ?? (t.transactionType === 'DIVIDEND' ? 0 : round2(Math.min(totalAmount * 0.001, 20)));
    const netAmount = t.transactionType === 'BUY' ? round2(totalAmount + charges) : round2(totalAmount - charges);
    return {
        id, userId: 'demo-user', exchange: null, realizedGain: null, realizedGainPercent: null,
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
        const g = groups[h.assetType] ||= { assetType: h.assetType, invested: 0, currentValue: 0, count: 0 };
        g.invested += h.totalInvested;
        g.currentValue += h.currentValue;
        g.count += 1;
    });
    return Object.values(groups).map(g => {
        const gain = g.currentValue - g.invested;
        return {
            ...g,
            invested: round2(g.invested),
            currentValue: round2(g.currentValue),
            gain: round2(gain),
            gainPercent: g.invested ? round2((gain / g.invested) * 100) : 0,
            allocation: totalValue ? round2((g.currentValue / totalValue) * 100) : 0,
        };
    }).sort((a, b) => b.currentValue - a.currentValue);
}

export function buildAnalytics(holdings, transactions) {
    const summary = buildSummary(holdings);
    const sorted = [...transactions].sort((a, b) => a.transactionDate.localeCompare(b.transactionDate));
    const realizedGain = round2(transactions.reduce((s, t) => s + (t.transactionType === 'SELL' ? Number(t.realizedGain || 0) : 0), 0));
    const totalDividendReceived = round2(transactions.reduce((s, t) => s + (t.transactionType === 'DIVIDEND' ? t.totalAmount : 0), 0));

    const flows = sorted
        .filter(t => ['BUY', 'SELL', 'DIVIDEND'].includes(t.transactionType))
        .map(t => ({ amount: t.transactionType === 'BUY' ? -t.netAmount : t.netAmount, date: new Date(t.transactionDate) }));
    if (summary.totalCurrentValue > 0) flows.push({ amount: summary.totalCurrentValue, date: new Date() });

    const first = sorted[0]?.transactionDate;
    const last = sorted[sorted.length - 1]?.transactionDate;
    const days = first ? Math.max(1, Math.round((Date.now() - new Date(first).getTime()) / DAY)) : 0;
    const years = days / 365;
    const cagr = summary.totalInvested > 0 && years > 0
        ? (Math.pow(summary.totalCurrentValue / summary.totalInvested, 1 / years) - 1) * 100 : 0;

    const performers = holdings.map(h => ({
        assetSymbol: h.assetSymbol, assetName: h.assetName, invested: h.totalInvested,
        currentValue: h.currentValue, gain: h.unrealizedGain, gainPercent: h.unrealizedGainPercent,
    }));

    return {
        totalInvested: summary.totalInvested,
        currentValue: summary.totalCurrentValue,
        totalGain: round2(summary.totalUnrealizedGain + realizedGain),
        totalGainPercent: summary.totalUnrealizedGainPercent,
        realizedGain,
        unrealizedGain: summary.totalUnrealizedGain,
        xirr: round2(xirr(flows) * 100),
        absoluteReturn: summary.totalUnrealizedGainPercent,
        cagr: round2(cagr),
        firstInvestmentDate: first || null,
        lastTransactionDate: last || null,
        investmentDurationDays: days,
        investmentDurationYears: round2(years),
        assetWiseAnalytics: byAssetType(holdings, summary.totalCurrentValue),
        topGainers: performers.filter(p => p.gain > 0).sort((a, b) => b.gainPercent - a.gainPercent).slice(0, 5),
        topLosers: performers.filter(p => p.gain < 0).sort((a, b) => a.gainPercent - b.gainPercent).slice(0, 5),
        totalDividendReceived,
    };
}
