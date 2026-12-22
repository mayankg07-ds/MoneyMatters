import { isoDate } from './format';

/** Quotes a cell, and defuses text that a spreadsheet would run as a formula. */
const cell = (value) => {
    if (typeof value === 'number') return String(value);
    let text = String(value ?? '');
    if (/^[=+\-@\t\r]/.test(text) && Number.isNaN(Number(text))) text = `'${text}`;
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** Downloads rows as <name>_<date>.csv. The BOM makes Excel read ₹ and Hindi names correctly. */
export function downloadCsv(name, headers, rows) {
    const body = [headers, ...rows].map(row => row.map(cell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF' + body], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${name}_${isoDate()}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
