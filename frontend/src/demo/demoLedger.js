/**
 * Browser copy of the backend's LedgerCalculator, for demo mode only: a position is always worked out by
 * replaying a symbol's transactions. Keep the rules in step with
 * src/main/java/com/moneymatters/portfolio/util/LedgerCalculator.java.
 */
export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const units = (n) => Math.round(n * 1e6) / 1e6; // hides float noise such as 0.30000000000000004

/** A refusal with the status and message the backend would send. */
export class DemoError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

export const byDate = (a, b) => a.transactionDate.localeCompare(b.transactionDate) || a.id - b.id;

export function replay(transactions) {
    let lots = []; // { qty, cost (with charges), atPrice (without) }
    const disposals = {}; // SELL id → { gain, gainPercent, costBasis, date }
    let firstPurchaseDate = null;
    const held = () => units(lots.reduce((s, l) => s + l.qty, 0));

    for (const t of [...transactions].sort(byDate)) {
        const type = t.transactionType;
        if (type === 'BUY') {
            lots.push({ qty: t.quantity, cost: t.totalAmount + t.charges, atPrice: t.totalAmount });
            firstPurchaseDate ??= t.transactionDate;
        } else if (type === 'SELL') {
            if (held() < t.quantity) {
                throw new DemoError(400, `Insufficient quantity: cannot sell ${t.quantity} of ${t.assetSymbol} on ${t.transactionDate}, only ${held()} held on that date`);
            }
            let left = t.quantity, costBasis = 0;
            while (left > 1e-9) {
                const lot = lots[0];
                const share = Math.min(left, lot.qty) / lot.qty;
                costBasis += lot.cost * share;
                left = units(left - lot.qty * share);
                lot.cost *= 1 - share;
                lot.atPrice *= 1 - share;
                lot.qty = units(lot.qty * (1 - share));
                if (lot.qty <= 0) lots.shift();
            }
            const gain = round2(t.totalAmount - t.charges - costBasis);
            disposals[t.id] = {
                gain, costBasis, date: t.transactionDate,
                gainPercent: costBasis > 0 ? round2((gain / costBasis) * 100) : 0,
            };
        } else if (type === 'BONUS' || type === 'SPLIT') {
            const before = held();
            if (!(before > 0)) throw new DemoError(400, `No ${t.assetSymbol} units were held on ${t.transactionDate}, so a ${type} cannot be recorded`);
            if (type === 'BONUS') lots.push({ qty: t.quantity, cost: 0, atPrice: 0 });
            else lots = lots.map(l => ({ ...l, qty: units(l.qty * (1 + t.quantity / before)) }));
        }
    }

    const quantity = held();
    const sum = (field) => lots.reduce((s, l) => s + l[field], 0);
    return {
        quantity,
        avgBuyPrice: quantity > 0 ? round2(sum('atPrice') / quantity) : 0,
        totalInvested: round2(sum('cost')),
        firstPurchaseDate,
        disposals,
    };
}
