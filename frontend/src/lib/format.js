/** ₹ with Indian digit grouping. */
export const inr = (v, digits = 0) => {
    const n = Number(v || 0);
    return (n < 0 ? '-₹' : '₹') + Math.abs(n).toLocaleString('en-IN', { maximumFractionDigits: digits });
};

/** Signed amount for gains: +₹1,200 / -₹300. */
export const inrSigned = (v, digits = 0) => (Number(v) > 0 ? '+' : '') + inr(v, digits);

export const percent = (v, digits = 2) => Number(v || 0).toFixed(digits) + '%';

export const percentSigned = (v, digits = 2) => (Number(v) > 0 ? '+' : '') + percent(v, digits);

/** Short ₹ labels for chart axes: ₹1.2Cr, ₹5L, ₹20K. */
export const inrShort = (v) => {
    const n = Math.abs(Number(v || 0));
    const sign = Number(v) < 0 ? '-' : '';
    const trim = (x) => String(Number(x.toFixed(1)));
    if (n >= 1e7) return `${sign}₹${trim(n / 1e7)}Cr`;
    if (n >= 1e5) return `${sign}₹${trim(n / 1e5)}L`;
    if (n >= 1e3) return `${sign}₹${trim(n / 1e3)}K`;
    return `${sign}₹${trim(n)}`;
};

export const shortDate = (iso) =>
    new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** Local calendar date as yyyy-mm-dd (toISOString would give the UTC date, a day early after midnight IST). */
export const isoDate = (date = new Date()) => {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/** yyyy-mm-dd of the day that is the given time before today. */
export const isoDateBefore = ({ days = 0, months = 0, years = 0 }) => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - years, d.getMonth() - months, d.getDate() - days);
    return isoDate(d);
};
