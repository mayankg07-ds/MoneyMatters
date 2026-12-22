import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip, Legend, ArcElement, BarElement } from 'chart.js';
import { inr, inrShort } from './format';

// Every file that draws a chart imports this one, so registration and defaults always run first,
// and pages without charts don't download Chart.js. Defaults for a plugin only exist once it is registered.
ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip, Legend, ArcElement, BarElement);
ChartJS.defaults.color = '#4B5563';
ChartJS.defaults.borderColor = 'rgba(15, 23, 42, 0.06)';
ChartJS.defaults.font.family = "'Inter', sans-serif";
ChartJS.defaults.plugins.tooltip.backgroundColor = '#0F172A';
ChartJS.defaults.plugins.tooltip.titleColor = '#FFFFFF';
ChartJS.defaults.plugins.tooltip.bodyColor = '#E5E7EB';
ChartJS.defaults.plugins.tooltip.padding = 10;
ChartJS.defaults.plugins.tooltip.cornerRadius = 8;

/** Chart.js options shared by every chart with rupees on the y axis; sized to stay readable on a phone. */
export const MONEY_AXIS_CHART = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
        legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } },
        tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${inr(c.parsed.y)}` } },
    },
    scales: {
        x: { grid: { display: false }, ticks: { autoSkipPadding: 12, maxRotation: 0 } },
        y: { ticks: { maxTicksLimit: 6, callback: inrShort } },
    },
};

export const STACKED_MONEY_CHART = {
    ...MONEY_AXIS_CHART,
    scales: {
        x: { ...MONEY_AXIS_CHART.scales.x, stacked: true },
        y: { ...MONEY_AXIS_CHART.scales.y, stacked: true },
    },
};

/** Doughnut without a legend, with rupee tooltips. */
export const MONEY_DOUGHNUT = {
    responsive: true,
    maintainAspectRatio: true,
    plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => `${c.label}: ${inr(c.parsed)}` } } },
};
