import { useId, useState } from 'react';

/** Slider with an editable value, because exact amounts are hard to hit by dragging on a phone. */
export default function SliderField({ label, value, onChange, min, max, step = 1, prefix = '', suffix = '' }) {
    const id = useId();
    const [draft, setDraft] = useState(null); // text while the user is typing
    const show = (n) => prefix + Number(n).toLocaleString('en-IN') + suffix;

    const commit = () => {
        const n = Number(draft);
        if (draft !== null && draft.trim() !== '' && Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)));
        setDraft(null);
    };

    return (
        <div className="slider-group">
            <div className="slider-header">
                <label className="slider-label" htmlFor={id}>{label}</label>
                <input
                    className="slider-value"
                    inputMode="decimal"
                    aria-label={`${label}, type a value`}
                    value={draft ?? show(value)}
                    onFocus={() => setDraft(String(value))}
                    onChange={(e) => setDraft(e.target.value.replace(/[^\d.]/g, ''))}
                    onBlur={commit}
                    onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                />
            </div>
            <input id={id} type="range" className="range-slider" min={min} max={max} step={step} value={value}
                onChange={(e) => onChange(Number(e.target.value))} />
            <div className="slider-range"><span>{show(min)}</span><span>{show(max)}</span></div>
        </div>
    );
}
