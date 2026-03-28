/**
 * ui/home.js — Portfolio table & summary card rendering for the Home view.
 */

import { state, sortState } from '../state.js';
import { getCurrentSpotPrice } from '../prices.js';
import { formatC } from '../utils.js';
import { openTickerFromPortfolio } from './navigation.js';
import { renderOrdersTable } from './orders.js';
import { renderHomeChart } from './charts.js';

export function updateHomeUI() {
  let totalMercado = 0;
  const tbody = document.getElementById('portfolio-table');
  if (!tbody) return;
  tbody.innerHTML = '';

  let rows = [];
  for (const [ticker, data] of Object.entries(state.holdings)) {
    if (data.shares <= 0) continue;
    const currentP = getCurrentSpotPrice(ticker) ?? data.cost_basis;
    const valorMerc = data.shares * currentP;
    totalMercado += valorMerc;
    const plusMinus = valorMerc - data.shares * data.cost_basis;
    rows.push({ ticker, shares: data.shares, cost: data.cost_basis, currentP, valorMerc, plusMinus, isPos: plusMinus >= 0 });
  }

  const totalPortafolio = totalMercado + state.cash;
  rows.forEach((r) => { r.pct = (r.valorMerc / totalPortafolio) * 100; });

  if (sortState.column) {
    rows.sort((a, b) => {
      const valA = a[sortState.column], valB = b[sortState.column];
      if (typeof valA === 'string') {
        if (valA < valB) return sortState.descending ? 1 : -1;
        if (valA > valB) return sortState.descending ? -1 : 1;
        return 0;
      }
      return sortState.descending ? valB - valA : valA - valB;
    });
  }

  rows.forEach((r) => {
    tbody.innerHTML += `
      <tr class="border-b last:border-0 hover:bg-gray-50 transition-colors">
        <td class="py-3 font-semibold">
          <button type="button" onclick="window.__nav.openTickerFromPortfolio('${r.ticker}')"
            class="text-left text-gray-900 hover:text-blue-600 transition-colors cursor-pointer">
            ${r.ticker}
          </button>
        </td>
        <td class="py-3">${r.shares.toFixed(4)}</td>
        <td class="py-3">${formatC(r.cost)}</td>
        <td class="py-3">${formatC(r.currentP)}</td>
        <td class="py-3 font-medium">${formatC(r.valorMerc)}</td>
        <td class="py-3 font-bold ${r.isPos ? 'text-green-500' : 'text-red-500'}">${formatC(r.plusMinus)}</td>
        <td class="py-3">${r.pct.toFixed(2)}%</td>
      </tr>`;
  });

  document.getElementById('port-value').innerText = formatC(totalPortafolio);
  document.getElementById('cash-available').innerText = formatC(state.cash);

  const rendAcum = ((totalPortafolio / state.capital) - 1) * 100;
  const ytdEl = document.getElementById('port-yield');
  ytdEl.innerText = `${rendAcum > 0 ? '+' : ''}${rendAcum.toFixed(2)}% Hist.`;
  ytdEl.className = `text-lg font-medium mb-1 ${rendAcum >= 0 ? 'text-green-500' : 'text-red-500'}`;

  renderOrdersTable('orders-table', { includeExecutionTime: false, includeExecutorEmail: false, includeEditAction: true });
  renderHomeChart();
}
