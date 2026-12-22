import { ArrowLeft, RotateCcw } from 'lucide-react';
import { Link } from 'react-router-dom';
import Header from '../Header';

/** Header, link back to the list and the two-panel layout every calculator shares. */
export default function CalculatorPage({ title, subtitle, form, children }) {
    return (
        <>
            <Header title={title} subtitle={subtitle} />
            <div className="page-content">
                <Link to="/calculators" className="back-link"><ArrowLeft size={14} /> All calculators</Link>
                <div className="calc-layout">
                    <div className="calc-input-panel"><div className="card">{form}</div></div>
                    <div className="calc-result-panel" aria-live="polite">{children}</div>
                </div>
            </div>
        </>
    );
}

export function CalculatorButtons({ label, busyLabel, loading = false, disabled = false, error = '', onCalculate, onReset }) {
    return (
        <>
            {error && <div className="form-error" role="alert">{error}</div>}
            <div className="btn-row">
                <button type="button" className="btn btn-primary" onClick={onCalculate} disabled={loading || disabled}>
                    {loading ? busyLabel : label}
                </button>
                <button type="button" className="btn btn-secondary" onClick={onReset}><RotateCcw size={14} /> Reset</button>
            </div>
        </>
    );
}

export function EmptyResult({ icon, children }) {
    return (
        <div className="card empty-result">
            {icon && <div className="empty-result-icon">{icon}</div>}
            <p>{children}</p>
        </div>
    );
}
