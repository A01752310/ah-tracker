/**
 * ui/stocks.js — Stocks list view with search/filter.
 */

import { state } from '../state.js';
import { getCurrentSpotPrice } from '../prices.js';
import { formatC } from '../utils.js';

function getTickerDailyStats(ticker) {
  const latest = getCurrentSpotPrice(ticker);
  const history = state.pricesMap[ticker];
  if (typeof latest !== 'number' || !history) return { latest: typeof latest === 'number' ? latest : null, change: null, changePct: null };

  const dates = Object.keys(history).sort();
  if (dates.length < 2) return { latest, change: null, changePct: null };

  const previous = history[dates[dates.length - 2]];
  if (typeof previous !== 'number' || previous === 0) return { latest, change: null, changePct: null };

  const change = latest - previous;
  const changePct = (latest / previous - 1) * 100;
  return { latest, change, changePct };
}

function getAllStocksRows() {
  return Array.from(new Set([
    ...Object.keys(state.latestPrices || {}),
    ...Object.keys(state.pricesMap || {}),
  ]))
    .sort((a, b) => a.localeCompare(b))
    .map((ticker) => ({ ticker, ...getTickerDailyStats(ticker) }));
}

export function renderStocksList(filterQuery = '') {
  const tbody = document.getElementById('stocks-table');
  const summary = document.getElementById('stocks-summary');
  if (!tbody || !summary) return;

  const normalized = (filterQuery || '').trim().toUpperCase();
  const allRows = getAllStocksRows();
  const rows = allRows.filter((r) => r.ticker.toUpperCase().includes(normalized));

  summary.innerText = normalized ? `${rows.length} resultados` : `${rows.length} emisoras`;

  if (!allRows.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="py-6 text-center text-gray-500">Carga precios históricos para ver el listado general de acciones.</td></tr>';
    return;
  }
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="py-6 text-center text-gray-500">No hay emisoras que coincidan con esa búsqueda.</td></tr>';
    return;
  }

  tbody.innerHTML = rows.map((row) => {
    const hasDailyStats = typeof row.change === 'number' && typeof row.changePct === 'number';
    const toneClass = !hasDailyStats ? 'text-gray-400' : row.change >= 0 ? 'text-green-600' : 'text-red-600';
    const changeLabel = hasDailyStats ? `${row.change >= 0 ? '+' : ''}${formatC(row.change)}` : '-';
    const pctLabel = hasDailyStats ? `${row.changePct >= 0 ? '+' : ''}${row.changePct.toFixed(2)}%` : '-';
    const priceLabel = typeof row.latest === 'number' ? formatC(row.latest) : '-';

    return `
      <tr onclick="window.__nav.openTickerFromStocks('${row.ticker}')" class="border-b last:border-0 hover:bg-gray-50 transition-colors cursor-pointer">
        <td class="py-3 font-semibold text-gray-900">${row.ticker}</td>
        <td class="py-3 font-medium">${priceLabel}</td>
        <td class="py-3 font-semibold ${toneClass}">${changeLabel}</td>
        <td class="py-3 font-semibold ${toneClass}">${pctLabel}</td>
      </tr>`;
  }).join('');
}

export function updateStocksUI() {
  const input = document.getElementById('stocks-search');
  renderStocksList(input ? input.value : '');
}
