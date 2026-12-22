import { ArrowUp, ArrowDown } from 'lucide-react';

/** Column header that sorts on click or Enter. `sort` comes from useSort(). */
export function SortHeader({ sort, col, children }) {
    const active = sort.key === col;
    return (
        <th aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
            <button type="button" className="sort-btn" onClick={() => sort.toggle(col)}>
                {children}
                <span className={`sort-icon ${active ? 'active' : ''}`}>
                    {active ? (sort.dir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />) : '⇅'}
                </span>
            </button>
        </th>
    );
}

/** On phones rows become cards and the header row is hidden, so sorting moves to this dropdown. */
export function SortSelect({ sort, options }) {
    return (
        <select
            className="select-field mobile-only"
            aria-label="Sort by"
            value={sort.key ? `${sort.key}:${sort.dir}` : ''}
            onChange={(e) => {
                const [key, dir] = e.target.value.split(':');
                sort.set(key || null, dir || 'asc');
            }}
        >
            <option value="">Sort by…</option>
            {options.flatMap(([key, label]) => [
                <option key={`${key}:desc`} value={`${key}:desc`}>{label}, high to low</option>,
                <option key={`${key}:asc`} value={`${key}:asc`}>{label}, low to high</option>,
            ])}
        </select>
    );
}
