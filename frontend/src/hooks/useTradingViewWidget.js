import { useEffect, useRef } from 'react';

const SCRIPT_BASE = 'https://s3.tradingview.com/external-embedding/embed-widget-';

/**
 * Mounts a TradingView embed widget into the returned ref.
 * TradingView widgets are a <script> tag whose body is the JSON config; the script
 * replaces itself with an iframe. Re-mounts whenever the widget or config changes.
 *
 * @param {string} widget  widget file name without prefix/suffix, e.g. 'market-overview'
 * @param {object} config  widget config (serialised to JSON)
 * @param {number} height  container height in px
 */
export default function useTradingViewWidget(widget, config, height) {
    const containerRef = useRef(null);
    const configJson = JSON.stringify(config);

    useEffect(() => {
        const el = containerRef.current;
        if (!el) return undefined;

        el.innerHTML = `<div class="tradingview-widget-container__widget" style="width:100%;height:${height}px"></div>`;
        const script = document.createElement('script');
        script.type = 'text/javascript';
        script.src = `${SCRIPT_BASE}${widget}.js`;
        script.async = true;
        script.innerHTML = configJson;
        el.appendChild(script);

        return () => { el.innerHTML = ''; };
    }, [widget, configJson, height]);

    return containerRef;
}
