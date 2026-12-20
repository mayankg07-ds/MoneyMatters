import { driver } from 'driver.js';
import 'driver.js/dist/driver.css';
import { DEMO_TOUR_KEY } from './demoMode';

/**
 * Guided feature walkthrough for demo mode. Steps span several pages:
 * before showing a step we navigate to its route and wait for the page to finish loading.
 */
const STEPS = [
    {
        route: '/dashboard', element: '.sidebar-nav', side: 'right',
        title: 'Welcome to MoneyMatters 👋',
        description: 'This is a sandbox loaded with a sample portfolio, so you can try everything without signing up. Every section of the app is one click away in this sidebar.',
    },
    {
        route: '/dashboard', element: '.stats-grid', side: 'bottom',
        title: 'Your wealth at a glance',
        description: 'Total invested, current value, overall gain and <b>XIRR</b>, calculated from your holdings and trades.',
    },
    {
        route: '/dashboard', element: '.two-col', side: 'top',
        title: 'Top holdings & recent activity',
        description: 'See your biggest positions and latest buys, sells and dividends without leaving the dashboard.',
    },
    {
        route: '/portfolio', element: '#holdings-table', side: 'top',
        title: 'Track every investment',
        description: 'Stocks, mutual funds, ETFs, bonds and gold in one table. Sort any column, and refresh prices from NSE/BSE.',
    },
    {
        route: '/portfolio', element: '#add-holding-btn', side: 'bottom', align: 'end',
        title: 'Go ahead, add something',
        description: 'Add, edit or delete holdings freely. In the demo, your changes stay in this browser tab only.',
    },
    {
        route: '/analytics', element: '.stats-grid', side: 'bottom',
        title: 'Real returns, not guesses',
        description: 'XIRR and CAGR account for <i>when</i> you invested, so you know your true annualised return. Asset allocation and top performers are below.',
    },
    {
        route: '/transactions', element: '.data-table-wrapper', side: 'top',
        title: 'A complete trade ledger',
        description: 'Every BUY, SELL, DIVIDEND, BONUS and SPLIT, with filters and one-click CSV export for tax time.',
    },
    {
        route: '/calculators', element: '.calc-grid', side: 'top',
        title: '9 calculators built for India',
        description: 'SIP step-up, retirement, loans, SWP, FD, RD, PPF, asset allocation and cash-flow planning. Open any one and play with the numbers.',
    },
    {
        route: '/markets', element: '.mkt-watchlist', side: 'bottom',
        title: 'Live markets & watchlist',
        description: 'Live charts, heatmaps and news for Indian and US markets. Press <kbd>Ctrl K</kbd> to search any stock and star it to follow it here.',
    },
    {
        route: '/markets', element: '.demo-banner-cta', side: 'bottom', align: 'end',
        title: 'Make it yours',
        description: 'Like what you see? Create a free account to track your real portfolio. You can restart this tour anytime from the banner.',
    },
];

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function waitForStep(step) {
    const deadline = Date.now() + 5000;
    await sleep(120); // let the route change render
    while (Date.now() < deadline) {
        const ready = window.location.pathname === step.route
            && !document.querySelector('.loading-spinner')
            && document.querySelector(step.element);
        if (ready) return;
        await sleep(100);
    }
}

let active = null;

export const isTourSeen = () => sessionStorage.getItem(DEMO_TOUR_KEY) === '1';

export function stopDemoTour() {
    active?.destroy();
    active = null;
}

/** Start (or restart) the walkthrough. `navigate` is react-router's navigate function. */
export async function startDemoTour(navigate) {
    if (active) return;
    sessionStorage.setItem(DEMO_TOUR_KEY, '1');

    let moving = false;
    const goTo = async (index) => {
        if (moving) return;
        if (index < 0) return;
        if (index >= STEPS.length) { tour.destroy(); return; }
        moving = true;
        const step = STEPS[index];
        if (window.location.pathname !== step.route) navigate(step.route);
        await waitForStep(step);
        moving = false;
        if (active === tour) tour.moveTo(index);
    };

    const tour = driver({
        showProgress: true,
        progressText: '{{current}} of {{total}}',
        nextBtnText: 'Next →',
        prevBtnText: '← Back',
        doneBtnText: 'Finish',
        popoverClass: 'mm-tour',
        overlayColor: '#0F172A',
        overlayOpacity: 0.55,
        stagePadding: 8,
        stageRadius: 14,
        smoothScroll: true,
        allowClose: true,
        steps: STEPS.map(({ element, title, description, side, align }) => ({
            element,
            popover: { title, description, side, align: align || 'start' },
        })),
        onNextClick: () => goTo(tour.getActiveIndex() + 1),
        onPrevClick: () => goTo(tour.getActiveIndex() - 1),
        onDestroyed: () => { if (active === tour) active = null; },
    });
    active = tour;

    const first = STEPS[0];
    if (window.location.pathname !== first.route) navigate(first.route);
    await waitForStep(first);
    if (active === tour) tour.drive(0);
}
