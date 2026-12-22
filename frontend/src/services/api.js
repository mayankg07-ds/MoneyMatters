import axios from 'axios';
import { isDemo } from '../demo/demoMode';
import { demoAdapter } from '../demo/demoAdapter';

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8082/api/v1',
  headers: { 'Content-Type': 'application/json' },
  timeout: 90000, // AI answers take ~20 s, and a sleeping free-tier server about a minute
});

// Demo mode: serve requests from the in-browser sandbox instead of the backend.
const realAdapter = axios.getAdapter(axios.defaults.adapter);
API.defaults.adapter = (config) => (isDemo() ? demoAdapter(config, realAdapter) : realAdapter(config));

// ─── Portfolio Holdings ───
export const holdingsApi = {
  create: (data) => API.post('/portfolio/holdings', data),
  update: (id, data) => API.put(`/portfolio/holdings/${id}`, data),
  delete: (id) => API.delete(`/portfolio/holdings/${id}`),
  getById: (id) => API.get(`/portfolio/holdings/${id}`),
  getByUser: () => API.get('/portfolio/holdings/user'),
  getSummary: () => API.get('/portfolio/holdings/user/summary'),
  refreshPrice: (id) => API.post(`/portfolio/holdings/${id}/refresh-price`),
  refreshAll: () => API.post('/portfolio/holdings/user/refresh-prices'),
};

// ─── Transactions ───
export const transactionsApi = {
  record: (data) => API.post('/portfolio/transactions', data),
  getByUser: () => API.get('/portfolio/transactions/user'),
  getBySymbol: (symbol) => API.get(`/portfolio/transactions/user/symbol/${symbol}`),
  getByDateRange: (start, end) =>
    API.get('/portfolio/transactions/user/date-range', { params: { startDate: start, endDate: end } }),
  calculateFIFO: (symbol, qty, price) =>
    API.get(`/portfolio/transactions/user/symbol/${symbol}/fifo`, { params: { quantity: qty, salePrice: price } }),
  delete: (id) => API.delete(`/portfolio/transactions/${id}`),
};

// ─── Portfolio Analytics ───
export const analyticsApi = {
  getByUser: () => API.get('/portfolio/analytics/user'),
  getByDateRange: (start, end) =>
    API.get('/portfolio/analytics/user/date-range', { params: { startDate: start, endDate: end } }),
  getHistory: (start) => API.get('/portfolio/analytics/user/history', { params: { startDate: start } }),
};

// ─── Stock Prices ───
export const pricesApi = {
  getCurrent: (symbol, exchange) => API.get(`/portfolio/prices/current/${symbol}`, { params: { exchange } }),
  getDetails: (symbol, exchange) => API.get(`/portfolio/prices/details/${symbol}`, { params: { exchange } }),
};

// ─── Markets ───
export const marketApi = {
  search: (q, { limit = 10, signal } = {}) => API.get('/market/search', { params: { q, limit }, signal }),
  resolve: (symbol) => API.get('/market/resolve', { params: { symbol } }),
};

// ─── Watchlist ───
export const watchlistApi = {
  list: ({ quotes = true } = {}) => API.get('/watchlist', { params: { quotes } }),
  add: (symbol) => API.post('/watchlist', { symbol }),
  remove: (symbol) => API.delete('/watchlist', { params: { symbol } }),
};

// ─── Calculators ───
export const calculatorsApi = {
  sipStepup: (data) => API.post('/calculators/sip-stepup/calculate', data),
  retirement: (data) => API.post('/calculators/retirement/plan', data),
  loanAnalyze: (data) => API.post('/calculators/loan/analyze', data),
  loanCompare: (data) => API.post('/calculators/loan/compare', data),
  assetAllocation: (data) => API.post('/calculators/asset-allocation/rebalance', data),
  cashflow: (data) => API.post('/calculators/cashflow/project', data),
  swp: (data) => API.post('/calculators/swp/calculate', data),
};

// ─── AI (Nemotron) ───
export const aiApi = {
  explainCalculator: (type, inputs, result) =>
    API.post('/ai/explain-calculator', { type, inputs, result }),
  analysePortfolio: () => API.post('/ai/analyse-portfolio'),
  followup: (topic, context, question) =>
    API.post('/ai/followup', { topic, context, question }),
  quota: () => API.get('/ai/quota'),
};

export default API;
