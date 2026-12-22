import { useMemo, useState } from 'react';

/** Client-side table sorting. Clicking the same column again flips the direction. */
export function useSort(rows) {
    const [key, setKey] = useState(null);
    const [dir, setDir] = useState('asc');

    const sorted = useMemo(() => {
        if (!key) return rows;
        const sign = dir === 'asc' ? 1 : -1;
        return [...rows].sort((a, b) => {
            const x = a[key], y = b[key];
            if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1; // blanks last
            return sign * (typeof x === 'string' ? x.localeCompare(String(y)) : x - y);
        });
    }, [rows, key, dir]);

    const toggle = (next) => {
        if (next === key) setDir(d => (d === 'asc' ? 'desc' : 'asc'));
        else { setKey(next); setDir('asc'); }
    };
    const set = (nextKey, nextDir) => { setKey(nextKey); setDir(nextDir); };

    return { sorted, key, dir, toggle, set };
}
