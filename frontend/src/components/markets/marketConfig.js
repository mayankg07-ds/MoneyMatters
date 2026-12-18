// TradingView widget configs + symbol helpers for the Markets hub.
//
// NOTE: TradingView's free embeds do NOT serve NSE data ("This symbol is only
// available on TradingView"). BSE symbols work, so every Indian symbol here uses
// the BSE: prefix, and user input like NSE:TCS / TCS.NS is mapped to BSE:TCS.

const THEME = {
    colorTheme: 'dark',
    isTransparent: true,
    locale: 'en',
};

const CHART_BG = '#060910';

// ─── Symbol lists ──────────────────────────────────────────────────────────
export const INDIA_STOCKS = [
    { symbol: 'BSE:RELIANCE', name: 'Reliance Industries' },
    { symbol: 'BSE:TCS', name: 'Tata Consultancy Services' },
    { symbol: 'BSE:HDFCBANK', name: 'HDFC Bank' },
    { symbol: 'BSE:ICICIBANK', name: 'ICICI Bank' },
    { symbol: 'BSE:INFY', name: 'Infosys' },
    { symbol: 'BSE:SBIN', name: 'State Bank of India' },
    { symbol: 'BSE:BHARTIARTL', name: 'Bharti Airtel' },
    { symbol: 'BSE:ITC', name: 'ITC' },
    { symbol: 'BSE:LT', name: 'Larsen & Toubro' },
    { symbol: 'BSE:HINDUNILVR', name: 'Hindustan Unilever' },
    { symbol: 'BSE:KOTAKBANK', name: 'Kotak Mahindra Bank' },
    { symbol: 'BSE:AXISBANK', name: 'Axis Bank' },
    { symbol: 'BSE:BAJFINANCE', name: 'Bajaj Finance' },
    { symbol: 'BSE:HCLTECH', name: 'HCL Technologies' },
    { symbol: 'BSE:WIPRO', name: 'Wipro' },
    { symbol: 'BSE:MARUTI', name: 'Maruti Suzuki' },
    { symbol: 'BSE:M_M', name: 'Mahindra & Mahindra' },
    { symbol: 'BSE:TATAMOTORS', name: 'Tata Motors' },
    { symbol: 'BSE:TATASTEEL', name: 'Tata Steel' },
    { symbol: 'BSE:SUNPHARMA', name: 'Sun Pharma' },
    { symbol: 'BSE:TITAN', name: 'Titan Company' },
    { symbol: 'BSE:ASIANPAINT', name: 'Asian Paints' },
    { symbol: 'BSE:ULTRACEMCO', name: 'UltraTech Cement' },
    { symbol: 'BSE:NTPC', name: 'NTPC' },
    { symbol: 'BSE:POWERGRID', name: 'Power Grid Corp' },
    { symbol: 'BSE:ADANIENT', name: 'Adani Enterprises' },
    { symbol: 'BSE:ADANIPORTS', name: 'Adani Ports' },
    { symbol: 'BSE:ETERNAL', name: 'Eternal (Zomato)' },
    { symbol: 'BSE:TECHM', name: 'Tech Mahindra' },
    { symbol: 'BSE:BEL', name: 'Bharat Electronics' },
];

export const US_STOCKS = [
    { symbol: 'NASDAQ:AAPL', name: 'Apple' },
    { symbol: 'NASDAQ:MSFT', name: 'Microsoft' },
    { symbol: 'NASDAQ:NVDA', name: 'NVIDIA' },
    { symbol: 'NASDAQ:GOOGL', name: 'Alphabet' },
    { symbol: 'NASDAQ:AMZN', name: 'Amazon' },
    { symbol: 'NASDAQ:META', name: 'Meta Platforms' },
    { symbol: 'NASDAQ:TSLA', name: 'Tesla' },
    { symbol: 'NASDAQ:NFLX', name: 'Netflix' },
    { symbol: 'NASDAQ:AMD', name: 'Advanced Micro Devices' },
    { symbol: 'NASDAQ:INTC', name: 'Intel' },
    { symbol: 'NYSE:ORCL', name: 'Oracle' },
    { symbol: 'NYSE:JPM', name: 'JPMorgan Chase' },
    { symbol: 'NYSE:BAC', name: 'Bank of America' },
    { symbol: 'NYSE:WFC', name: 'Wells Fargo' },
    { symbol: 'NYSE:V', name: 'Visa' },
    { symbol: 'NYSE:MA', name: 'Mastercard' },
    { symbol: 'NYSE:WMT', name: 'Walmart' },
    { symbol: 'NYSE:KO', name: 'Coca-Cola' },
    { symbol: 'NYSE:DIS', name: 'Walt Disney' },
    { symbol: 'NYSE:INFY', name: 'Infosys ADR' },
];

export const POPULAR_STOCKS = [
    ...INDIA_STOCKS.map(s => ({ ...s, market: 'India' })),
    ...US_STOCKS.map(s => ({ ...s, market: 'US' })),
];

const pick = (list, syms) => syms.map(sym => list.find(s => s.symbol === sym));

/**
 * Turns user input into a TradingView symbol.
 *   "NSE:TCS" / "TCS.NS" / "TCS.BO" → "BSE:TCS"   (NSE isn't available in embeds)
 *   "nasdaq:aapl"                   → "NASDAQ:AAPL"
 *   "AAPL"                          → "AAPL"      (TradingView resolves bare tickers)
 */
export function toTradingViewSymbol(input) {
    const raw = String(input || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!raw) return '';
    const yahoo = raw.match(/^([A-Z0-9&_-]+)\.(NS|BO)$/);
    if (yahoo) return `BSE:${yahoo[1].replace('&', '_')}`;
    if (raw.startsWith('NSE:')) return `BSE:${raw.slice(4)}`;
    return raw;
}

export const stockPath = (symbol) => `/markets/stock/${encodeURIComponent(symbol)}`;

// ─── Markets page widgets ─────────────────────────────────────────────────
export const MARKET_OVERVIEW_CONFIG = {
    ...THEME,
    dateRange: '12M',
    showChart: true,
    showSymbolLogo: true,
    showFloatingTooltip: true,
    width: '100%',
    height: 600,
    plotLineColorGrowing: '#10b981',
    plotLineColorFalling: '#10b981',
    gridLineColor: 'rgba(240, 243, 250, 0)',
    scaleFontColor: '#8899aa',
    belowLineFillColorGrowing: 'rgba(16, 185, 129, 0.12)',
    belowLineFillColorFalling: 'rgba(16, 185, 129, 0.12)',
    belowLineFillColorGrowingBottom: 'rgba(16, 185, 129, 0)',
    belowLineFillColorFallingBottom: 'rgba(16, 185, 129, 0)',
    symbolActiveColor: 'rgba(16, 185, 129, 0.08)',
    tabs: [
        {
            title: 'Indices',
            symbols: [
                { s: 'BSE:SENSEX', d: 'S&P BSE Sensex' },
                { s: 'BSE:BSE100', d: 'BSE 100' },
                { s: 'BSE:BSE500', d: 'BSE 500' },
                { s: 'FOREXCOM:SPXUSD', d: 'S&P 500' },
                { s: 'FOREXCOM:NSXUSD', d: 'Nasdaq 100' },
                { s: 'FOREXCOM:DJI', d: 'Dow Jones 30' },
            ],
        },
        {
            title: 'India',
            symbols: pick(INDIA_STOCKS, ['BSE:RELIANCE', 'BSE:TCS', 'BSE:HDFCBANK', 'BSE:ICICIBANK', 'BSE:INFY', 'BSE:SBIN'])
                .map(s => ({ s: s.symbol, d: s.name })),
        },
        {
            title: 'US Tech',
            symbols: pick(US_STOCKS, ['NASDAQ:AAPL', 'NASDAQ:MSFT', 'NASDAQ:NVDA', 'NASDAQ:GOOGL', 'NASDAQ:AMZN', 'NASDAQ:META'])
                .map(s => ({ s: s.symbol, d: s.name })),
        },
        {
            title: 'US Finance',
            symbols: pick(US_STOCKS, ['NYSE:JPM', 'NYSE:BAC', 'NYSE:WFC', 'NYSE:V', 'NYSE:MA'])
                .map(s => ({ s: s.symbol, d: s.name })),
        },
    ],
};

// Only SENSEX renders for India; NIFTY50 / BSE100 / BSE500 silently fall back to the US map.
export const HEATMAP_SOURCES = {
    India: { dataSource: 'SENSEX', label: 'Sensex 30' },
    US: { dataSource: 'SPX500', label: 'S&P 500' },
};

export const heatmapConfig = (market) => ({
    ...THEME,
    dataSource: HEATMAP_SOURCES[market].dataSource,
    blockSize: 'market_cap_basic',
    blockColor: 'change',
    grouping: 'sector',
    exchanges: [],
    hasTopBar: false,
    isDataSetEnabled: false,
    isZoomEnabled: true,
    hasSymbolTooltip: true,
    isMonoSize: false,
    width: '100%',
    height: 600,
});

export const TOP_STORIES_CONFIG = {
    ...THEME,
    displayMode: 'regular',
    feedMode: 'market',
    market: 'stock',
    width: '100%',
    height: 600,
};

const quoteGroup = (name, list, syms) => ({
    name,
    symbols: pick(list, syms).map(s => ({ name: s.symbol, displayName: s.name })),
});

export const MARKET_QUOTES_CONFIG = {
    ...THEME,
    width: '100%',
    height: 600,
    showSymbolLogo: true,
    symbolsGroups: [
        quoteGroup('India · Banking', INDIA_STOCKS, ['BSE:HDFCBANK', 'BSE:ICICIBANK', 'BSE:SBIN', 'BSE:KOTAKBANK', 'BSE:AXISBANK', 'BSE:BAJFINANCE']),
        quoteGroup('India · IT', INDIA_STOCKS, ['BSE:TCS', 'BSE:INFY', 'BSE:HCLTECH', 'BSE:WIPRO', 'BSE:TECHM']),
        quoteGroup('US · Technology', US_STOCKS, ['NASDAQ:AAPL', 'NASDAQ:MSFT', 'NASDAQ:NVDA', 'NASDAQ:GOOGL', 'NASDAQ:META', 'NYSE:ORCL']),
        quoteGroup('US · Financial', US_STOCKS, ['NYSE:JPM', 'NYSE:BAC', 'NYSE:WFC', 'NYSE:V', 'NYSE:MA']),
    ],
};

// ─── Stock detail widgets ─────────────────────────────────────────────────
export const symbolInfoConfig = (symbol) => ({ ...THEME, symbol, width: '100%', height: 170 });

const advancedChart = (symbol, style) => ({
    symbol,
    style,
    theme: 'dark',
    locale: 'en',
    interval: 'D',
    timezone: 'Asia/Kolkata',
    allow_symbol_change: false,
    calendar: false,
    details: style === 1,
    hide_side_toolbar: true,
    hide_top_toolbar: false,
    hide_legend: false,
    hide_volume: false,
    hotlist: false,
    save_image: false,
    withdateranges: false,
    backgroundColor: CHART_BG,
    gridColor: 'rgba(255, 255, 255, 0.04)',
    watchlist: [],
    compareSymbols: [],
    studies: [],
    width: '100%',
    height: 560,
});

export const candleChartConfig = (symbol) => advancedChart(symbol, 1);
export const baselineChartConfig = (symbol) => advancedChart(symbol, 10);

export const technicalAnalysisConfig = (symbol) => ({
    ...THEME, symbol, interval: '1h', width: '100%', height: 420, largeChartUrl: '',
});

export const companyProfileConfig = (symbol) => ({ ...THEME, symbol, width: '100%', height: 440 });

export const financialsConfig = (symbol) => ({
    ...THEME, symbol, displayMode: 'regular', width: '100%', height: 480, largeChartUrl: '',
});
