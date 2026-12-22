import { useEffect, useState } from 'react';
import { Line } from 'react-chartjs-2';
import '../lib/charts';
import { analyticsApi } from '../services/api';
import { apiErrorMessage } from '../lib/errors';
import { inr, inrShort, isoDateBefore, shortDate } from '../lib/format';

const RANGES = {
    '1W': { days: 7 }, '1M': { months: 1 }, '6M': { months: 6 }, '1Y': { years: 1 }, ALL: null,
};

const OPTIONS = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
        legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } },
        tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${inr(c.parsed.y)}` } },
    },
    scales: {
        x: { grid: { display: false }, ticks: { maxTicksLimit: 5, maxRotation: 0, font: { size: 11 } } },
        y: { ticks: { maxTicksLimit: 5, callback: inrShort, font: { size: 11 } } },
    },
};

/** Portfolio value against money invested, from real closing prices. */
export default function PerformanceChart() {
    const [range, setRange] = useState('1Y');
    const [state, setState] = useState({ range: null, data: null, error: '' });

    useEffect(() => {
        let cancelled = false;
        const back = RANGES[range];
        analyticsApi.getHistory(back ? isoDateBefore(back) : undefined)
            .then(res => { if (!cancelled) setState({ range, data: res.data.data, error: '' }); })
            .catch(err => {
                console.error(err);
                if (!cancelled) setState({ range, data: null, error: apiErrorMessage(err, 'Could not load the chart.') });
            });
        return () => { cancelled = true; };
    }, [range]);

    const loading = state.range !== range;
    const points = state.data?.points || [];
    const atCost = state.data?.symbolsValuedAtCost || [];

    return (
        <div className="card">
            <div className="card-header">
                <h3>Performance Overview</h3>
                <div className="tab-group" role="group" aria-label="Chart period">
                    {Object.keys(RANGES).map(r => (
                        <button type="button" key={r} className={`tab-btn ${range === r ? 'active' : ''}`}
                            aria-pressed={range === r} onClick={() => setRange(r)}>{r}</button>
                    ))}
                </div>
            </div>
            <div className="chart-box" style={{ opacity: loading && points.length ? 0.5 : 1 }}>
                {points.length > 0 ? (
                    <Line options={OPTIONS} data={{
                        labels: points.map(p => shortDate(p.date)),
                        datasets: [
                            { label: 'Value', data: points.map(p => p.value), fill: true, borderColor: '#0F172A', backgroundColor: 'rgba(15, 23, 42, 0.08)', tension: 0.2, pointRadius: 0, borderWidth: 2 },
                            { label: 'Invested', data: points.map(p => p.invested), borderColor: '#9CA3AF', borderDash: [6, 4], stepped: true, pointRadius: 0, borderWidth: 2 },
                        ],
                    }} />
                ) : (
                    <div className="empty-result" style={{ height: '100%', minHeight: 0 }}>
                        <p>{loading ? 'Loading price history…' : state.error || 'Your portfolio value over time will appear here once you add a holding.'}</p>
                    </div>
                )}
            </div>
            {atCost.length > 0 && (
                <p className="form-hint" style={{ marginTop: 12 }}>
                    No price history for {atCost.join(', ')}, so {atCost.length === 1 ? 'it is' : 'they are'} shown at cost until today.
                </p>
            )}
        </div>
    );
}
