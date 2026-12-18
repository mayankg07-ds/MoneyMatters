import { useState } from 'react';
import Header from '../components/Header';
import TradingViewWidget from '../components/markets/TradingViewWidget';
import StockSearch from '../components/markets/StockSearch';
import WatchlistCard from '../components/markets/WatchlistCard';
import {
    MARKET_OVERVIEW_CONFIG,
    MARKET_QUOTES_CONFIG,
    TOP_STORIES_CONFIG,
    HEATMAP_SOURCES,
    heatmapConfig,
} from '../components/markets/marketConfig';
import '../components/markets/Markets.css';

export default function Markets() {
    const [heatMarket, setHeatMarket] = useState('India');

    const heatToggle = (
        <div className="mkt-toggle" role="group" aria-label="Heatmap market">
            {Object.entries(HEATMAP_SOURCES).map(([key, src]) => (
                <button
                    key={key}
                    type="button"
                    className={heatMarket === key ? 'active' : ''}
                    onClick={() => setHeatMarket(key)}
                    title={src.label}
                >
                    {key}
                </button>
            ))}
        </div>
    );

    return (
        <>
            <Header title="Markets" subtitle="Live Indian & US market overview" actions={<StockSearch />} />
            <div className="page-content mkt-page">
                <WatchlistCard />
                <div className="mkt-grid">
                    <TradingViewWidget title="Market Overview" widget="market-overview" config={MARKET_OVERVIEW_CONFIG} height={600} />
                    <TradingViewWidget
                        title={`Stock Heatmap · ${HEATMAP_SOURCES[heatMarket].label}`}
                        actions={heatToggle}
                        widget="stock-heatmap"
                        config={heatmapConfig(heatMarket)}
                        height={600}
                    />
                    <TradingViewWidget title="Top Stories" widget="timeline" config={TOP_STORIES_CONFIG} height={600} />
                    <TradingViewWidget title="Market Quotes" widget="market-quotes" config={MARKET_QUOTES_CONFIG} height={600} />
                </div>
                <p className="mkt-footnote">
                    Market data by TradingView. Indian prices are shown from BSE (NSE data isn't available in embedded widgets).
                </p>
            </div>
        </>
    );
}
