/**
 * ui/universo.js — Universo view: universe of stocks ranked by metrics.
 */

import { state } from '../state.js';
import { openTickerFromUniverso } from './navigation.js';

export function updateUniversoUI() {
  const container = document.getElementById('universo-grids');
  if (!container) return;

  if (!Object.keys(state.pricesMap).length) {
    container.innerHTML = '<p class="text-gray-500">Carga precios históricos primero para generar métricas del universo.</p>';
    return;
  }

  const allDates = new Set();
  for (const t in state.pricesMap) for (const d in state.pricesMap[t]) allDates.add(d);
  const sortedDates = Array.from(allDates).sort();
  const lastDateStr = sortedDates[sortedDates.length - 1];
  const currentYear = lastDateStr.substring(0, 4);
  const ytdStartStr = sortedDates.find((d) => d.startsWith(currentYear)) || sortedDates[0];

  const latestScores = {};
  state.operations.forEach((op) => {
    latestScores[op.ticker] = {
      composite: op.composite_score || 0,
      quality: op.quality_score || 0,
      momentum: op.momentum_score || 0,
      alpharank: op.alpharank_score || 0,
    };
  });

  const uniMetrics = [];
  for (const t in state.pricesMap) {
    const pYtd = state.pricesMap[t][ytdStartStr];
    const pLast = state.pricesMap[t][lastDateStr];
    const retYTD = pYtd && pLast ? pLast / pYtd - 1 : 0;

    const datesT = Object.keys(state.pricesMap[t]).sort();
    const returns = [];
    for (let i = 1; i < datesT.length; i++) {
      const pr0 = state.pricesMap[t][datesT[i - 1]];
      const pr1 = state.pricesMap[t][datesT[i]];
      if (pr0 > 0) returns.push(pr1 / pr0 - 1);
    }

    let vol = 0;
    if (returns.length > 5) {
      const m = returns.reduce((a, b) => a + b, 0) / returns.length;
      const v = returns.reduce((a, b) => a + Math.pow(b - m, 2), 0) / (returns.length - 1);
      vol = Math.sqrt(v) * Math.sqrt(252);
    }

    uniMetrics.push({ ticker: t, retYTD, volatility: vol, scores: latestScores[t] || { composite: 0, quality: 0, momentum: 0, alpharank: 0 } });
  }

  const buildList = (title, items, formatFunc, colorClass = '') => {
    const lis = items.map((item, idx) => `
      <button type="button" onclick="window.__nav.openTickerFromUniverso('${item.ticker}')"
        class="w-full flex justify-between items-center py-2 border-b last:border-0 hover:bg-gray-50 px-2 rounded transition-colors text-left">
        <span class="font-medium text-sm text-gray-700">${idx + 1}. ${item.ticker}</span>
        <span class="font-bold text-sm ${colorClass}">${formatFunc(item)}</span>
      </button>`).join('');
    return `<div class="glass-card flex-1">
      <h3 class="font-bold text-md mb-3 text-gray-800 border-b pb-2">${title}</h3>
      <div class="space-y-1">${lis || '<p class="text-xs text-gray-400">Sin datos</p>'}</div>
    </div>`;
  };

  const pct = (item) => (item.retYTD * 100).toFixed(2) + '%';
  const vol = (item) => (item.volatility * 100).toFixed(2) + '%';
  const score = (key) => (item) => Number(item.scores[key]).toFixed(4);

  const withScores = uniMetrics.filter((i) => i.scores.composite !== 0);

  container.innerHTML = `
    ${buildList('Mayor Rendimiento YTD', [...uniMetrics].sort((a, b) => b.retYTD - a.retYTD).slice(0, 5), pct, 'text-green-600')}
    ${buildList('Menor Rendimiento YTD', [...uniMetrics].sort((a, b) => a.retYTD - b.retYTD).slice(0, 5), pct, 'text-red-600')}
    ${buildList('Mayor Riesgo (Volatilidad)', [...uniMetrics].sort((a, b) => b.volatility - a.volatility).slice(0, 5), vol, 'text-orange-500')}
    ${buildList('Menor Riesgo (Volatilidad)', [...uniMetrics].filter((i) => i.volatility > 0).sort((a, b) => a.volatility - b.volatility).slice(0, 5), vol, 'text-blue-500')}
    ${buildList('Top Composite Score', [...withScores].sort((a, b) => b.scores.composite - a.scores.composite).slice(0, 5), score('composite'))}
    ${buildList('Top Quality Score', [...withScores].sort((a, b) => b.scores.quality - a.scores.quality).slice(0, 5), score('quality'))}
    ${buildList('Top Momentum Score', [...withScores].sort((a, b) => b.scores.momentum - a.scores.momentum).slice(0, 5), score('momentum'))}
    ${buildList('Top AlphaRank Score', [...withScores].sort((a, b) => b.scores.alpharank - a.scores.alpharank).slice(0, 5), score('alpharank'))}
  `;
}
