/** Page buttons with a sliding window, so long lists still fit on a phone. */
export default function Pagination({ page, perPage, total, onChange }) {
    const pages = Math.ceil(total / perPage);
    if (pages <= 1) return null;
    const start = Math.max(1, Math.min(page - 1, pages - 2));
    const visible = Array.from({ length: Math.min(3, pages) }, (_, i) => start + i);

    return (
        <div className="pagination">
            <div className="page-info">
                Showing <span>{(page - 1) * perPage + 1}</span> to <span>{Math.min(page * perPage, total)}</span> of <span>{total}</span>
            </div>
            <div className="page-buttons">
                <button type="button" className="page-btn" aria-label="Previous page" disabled={page === 1} onClick={() => onChange(page - 1)}>‹</button>
                {visible.map(n => (
                    <button type="button" key={n} className={`page-btn ${page === n ? 'active' : ''}`}
                        aria-current={page === n ? 'page' : undefined} onClick={() => onChange(n)}>{n}</button>
                ))}
                <button type="button" className="page-btn" aria-label="Next page" disabled={page === pages} onClick={() => onChange(page + 1)}>›</button>
            </div>
        </div>
    );
}
