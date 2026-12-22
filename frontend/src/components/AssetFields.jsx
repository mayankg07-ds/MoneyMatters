import { useState } from 'react';
import nifty500 from '../assets/nifty500.json';

const ASSET_TYPES = ['STOCK', 'MUTUAL_FUND', 'ETF', 'BOND', 'GOLD'];
const GOLD = { assetName: 'Gold', assetSymbol: 'GOLD', exchange: 'NONE' };

const search = (text) => {
    const needle = text.trim().toLowerCase();
    if (!needle) return [];
    return nifty500.filter(s => s.Symbol?.toLowerCase().includes(needle)
        || s['Company Name']?.toLowerCase().includes(needle)).slice(0, 10);
};

/** Asset type, name, symbol and exchange, with NIFTY 500 suggestions. Shared by the holding and transaction forms. */
export default function AssetFields({ form, onChange }) {
    const [open, setOpen] = useState(null); // field whose suggestions are showing
    const suggestions = open ? search(form[open]) : [];

    const changeType = (assetType) => {
        if (assetType === 'GOLD') onChange({ assetType, ...GOLD });
        else if (form.assetType === 'GOLD') onChange({ assetType, assetName: '', assetSymbol: '', exchange: 'NSE' });
        else onChange({ assetType });
    };

    const textField = (field, label, placeholder) => (
        <div className="input-group autocomplete-container">
            <label htmlFor={`asset-${field}`}>{label}</label>
            <input
                id={`asset-${field}`} className="input-field" placeholder={placeholder} required autoComplete="off"
                autoCapitalize={field === 'assetSymbol' ? 'characters' : undefined}
                value={form[field]}
                onChange={e => { onChange({ [field]: e.target.value }); setOpen(field); }}
                onBlur={() => setOpen(null)}
            />
            {open === field && suggestions.length > 0 && (
                <ul className="autocomplete-dropdown">
                    {suggestions.map(s => (
                        <li key={s.Symbol} className="autocomplete-item"
                            onPointerDown={e => e.preventDefault() /* keep focus, so blur does not close the list first */}
                            onClick={() => { onChange({ assetSymbol: s.Symbol, assetName: s['Company Name'], exchange: 'NSE' }); setOpen(null); }}>
                            <span className="autocomplete-item-symbol">{s.Symbol}</span>
                            <span className="autocomplete-item-name">{s['Company Name']}</span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );

    return (
        <>
            <div className="input-group">
                <label htmlFor="asset-type">Asset Type</label>
                <select id="asset-type" className="select-field" value={form.assetType} onChange={e => changeType(e.target.value)}>
                    {ASSET_TYPES.map(t => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
                </select>
            </div>
            {form.assetType !== 'GOLD' && (
                <>
                    {textField('assetName', 'Asset Name', 'e.g. Reliance Industries')}
                    <div className="form-row">
                        {textField('assetSymbol', 'Symbol', 'e.g. RELIANCE')}
                        <div className="input-group">
                            <label htmlFor="asset-exchange">Exchange</label>
                            <select id="asset-exchange" className="select-field" value={form.exchange} onChange={e => onChange({ exchange: e.target.value })}>
                                <option value="NSE">NSE</option>
                                <option value="BSE">BSE</option>
                            </select>
                        </div>
                    </div>
                </>
            )}
        </>
    );
}
