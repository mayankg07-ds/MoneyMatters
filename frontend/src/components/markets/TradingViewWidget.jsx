import { memo } from 'react';
import useTradingViewWidget from '../../hooks/useTradingViewWidget';

function TradingViewWidget({ widget, config, height = 600, title, actions, className = '' }) {
    const ref = useTradingViewWidget(widget, config, height);

    return (
        <section className={`tv-card ${className}`}>
            {(title || actions) && (
                <div className="tv-card-header">
                    {title && <h3>{title}</h3>}
                    {actions}
                </div>
            )}
            <div className="tradingview-widget-container" ref={ref} style={{ height, width: '100%' }} />
        </section>
    );
}

export default memo(TradingViewWidget);
