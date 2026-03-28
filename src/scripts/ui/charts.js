/**
 * ui/charts.js — All Chart.js renderers: home chart, ticker chart, active weights tornado.
 */

import { Chart } from 'chart.js/auto';
import { state, charts } from '../state.js';
import { buildTimeSeries } from '../portfolio.js';
import { getCurrentSpotPrice } from '../prices.js';
import { formatC } from '../utils.js';

export function updateChartPeriod(period) {
  state.chartPeriod = period;
  document.querySelectorAll('.filter-btn').forEach((btn) => {
    btn.classList.remove('bg-black', 'text-white', 'font-medium');
    btn.classList.add('border', 'border-gray-300', 'text-black');
  });
  const activeBtn = document.querySelector(`.filter-btn[data-period="${period}"]`);
  if (activeBtn) {
    activeBtn.classList.remove('border', 'border-gray-300');
    activeBtn.classList.add('bg-black', 'text-white', 'font-medium');
  }
  renderHomeChart();
}

export function renderHomeChart() {
  const el = document.getElementById('homeChart');
  if (!el) return;
  const ctx = el.getContext('2d');
  if (charts.home) { charts.home.destroy(); charts.home = null; }

  const ts = buildTimeSeries();
  if (!ts) return;

  let { dates, port, bench } = ts;

  if (state.chartPeriod !== 'ALL') {
    const lastDate = new Date(dates[dates.length - 1]);
    const startDate = new Date(lastDate);
    if (state.chartPeriod === '1W') startDate.setDate(lastDate.getDate() - 7);
    if (state.chartPeriod === '1M') startDate.setMonth(lastDate.getMonth() - 1);
    if (state.chartPeriod === '1Y') startDate.setFullYear(lastDate.getFullYear() - 1);
    const startIndex = dates.findIndex((d) => new Date(d) >= startDate);
    if (startIndex !== -1) { dates = dates.slice(startIndex); port = port.slice(startIndex); bench = bench.slice(startIndex); }
  }

  charts.home = new Chart(ctx, {
    type: 'line',
    data: {
      labels: dates,
      datasets: [
        { label: 'Mi Portafolio (MXN)', data: port, borderColor: '#2563eb', borderWidth: 2, tension: 0.2, pointRadius: 0, fill: { target: 'origin', bottomColor: 'rgba(37,99,235,0.05)' } },
        { label: 'Mextrac09 (MXN)', data: bench, borderColor: '#9ca3af', borderDash: [5, 5], borderWidth: 1.5, tension: 0.2, pointRadius: 0 },
      ],
    },
    options: {
      responsive: true,
      interaction: { intersect: false, mode: 'index' },
      plugins: {
        legend: { position: 'top', align: 'end' },
        tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${formatC(c.raw)}` } },
      },
      scales: {
        y: { ticks: { callback: (v) => `$${(v / 1_000_000).toFixed(2)}M` }, grid: { color: '#f3f4f6' } },
        x: { ticks: { maxTicksLimit: 8 }, grid: { display: false } },
      },
    },
  });
}

export function renderActiveWeightsChart() {
  const el = document.getElementById('tornadoChart');
  if (!el) return;
  const ctx = el.getContext('2d');
  if (charts.tornado) { charts.tornado.destroy(); charts.tornado = null; }

  let totalP = state.cash;
  for (const [t, d] of Object.entries(state.holdings))
    totalP += d.shares * (getCurrentSpotPrice(t) || d.cost_basis || 0);

  const activeWeights = [];
  new Set([...Object.keys(state.benchmark), ...Object.keys(state.holdings)]).forEach((t) => {
    const bw = state.benchmark[t] || 0;
    const pw = state.holdings[t]
      ? (state.holdings[t].shares * (getCurrentSpotPrice(t) || state.holdings[t].cost_basis || 0)) / totalP
      : 0;
    if (Math.abs((pw - bw) * 100) > 0.01) activeWeights.push({ ticker: t, valor: (pw - bw) * 100 });
  });
  activeWeights.sort((a, b) => b.valor - a.valor);

  el.parentElement.style.height = `${Math.max(384, activeWeights.length * 25)}px`;

  charts.tornado = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: activeWeights.map((i) => i.ticker),
      datasets: [{
        label: 'Over/Under Weight (%)',
        data: activeWeights.map((i) => i.valor),
        backgroundColor: activeWeights.map((i) => i.valor > 0 ? 'rgba(34,197,94,0.85)' : 'rgba(239,68,68,0.85)'),
        borderWidth: 0, borderRadius: 4,
      }],
    },
    options: {
      indexAxis: 'y', responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: '#e5e7eb' }, ticks: { callback: (v) => `${v}%` } },
        y: { grid: { display: false }, ticks: { autoSkip: false } },
      },
    },
  });
}

export function renderTickerChart(ticker) {
  const el = document.getElementById('tickerChart');
  if (!el) return;
  const ctx = el.getContext('2d');
  if (charts.ticker) { charts.ticker.destroy(); charts.ticker = null; }
  if (!state.pricesMap[ticker]) return;

  const dates = Object.keys(state.pricesMap[ticker]).sort();
  const prices = dates.map((d) => state.pricesMap[ticker][d]);

  charts.ticker = new Chart(ctx, {
    type: 'line',
    data: {
      labels: dates,
      datasets: [{ label: `Precio Histórico ${ticker}`, data: prices, borderColor: '#2563eb', borderWidth: 2, tension: 0.1, pointRadius: 0, fill: { target: 'origin', bottomColor: 'rgba(37,99,235,0.05)' } }],
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => formatC(c.raw) } } },
      scales: { y: { grid: { color: '#f3f4f6' } }, x: { display: false } },
    },
  });
}
