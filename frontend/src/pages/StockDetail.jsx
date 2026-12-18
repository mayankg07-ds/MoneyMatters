import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Header from '../components/Header';
import TradingViewWidget from '../components/markets/TradingViewWidget';
import StockSearch from '../components/markets/StockSearch';
import StockActions from '../components/markets/StockActions';
import {
    toTradingViewSymbol,
    symbolInfoConfig,
    candleChartConfig,
    baselineChartConfig,
    technicalAnalysisConfig,
    companyProfileConfig,
    financialsConfig,
} from '../components/markets/marketConfig';
import '../components/markets/Markets.css';

export default function StockDetail() {
    const { symbol: raw } = useParams();
    const symbol = toTradingViewSymbol(raw);
    const ticker = symbol.includes(':') ? symbol.split(':')[1] : symbol;

    return (
        <>
            <Header title={ticker} subtitle={symbol} actions={<StockSearch />} />
            <div className="page-content mkt-page">
                <div className="mkt-detail-toolbar">
                    <Link to="/markets" className="mkt-back"><ArrowLeft size={15} /> Back to Markets</Link>
                    <StockActions key={symbol} symbol={symbol} />
                </div>
                {/* key={symbol} remounts every widget when navigating between stocks */}
                <div className="mkt-detail-grid" key={symbol}>
                    <div className="mkt-col">
                        <TradingViewWidget widget="symbol-info" config={symbolInfoConfig(symbol)} height={170} />
                        <TradingViewWidget title="Price Chart" widget="advanced-chart" config={candleChartConfig(symbol)} height={560} />
                        <TradingViewWidget title="Trend" widget="advanced-chart" config={baselineChartConfig(symbol)} height={560} />
                    </div>
                    <div className="mkt-col">
                        <TradingViewWidget title="Technical Analysis" widget="technical-analysis" config={technicalAnalysisConfig(symbol)} height={420} />
                        <TradingViewWidget title="Company Profile" widget="symbol-profile" config={companyProfileConfig(symbol)} height={440} />
                        <TradingViewWidget title="Financials" widget="financials" config={financialsConfig(symbol)} height={480} />
                    </div>
                </div>
            </div>
        </>
    );
}
