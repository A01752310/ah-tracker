/**
 * ui/navigation.js — Tab-based navigation and search logic.
 */

import { state, sortState } from '../state.js';
import { updateHomeUI } from './home.js';
import { updateMetricsUI } from './metrics.js';
import { updateUniversoUI } from './universo.js';
import { updateStocksUI } from './stocks.js';
import { updateOrdersUI } from './orders.js';
import { updateTickerUI } from './ticker.js';
import { getCurrentSpotPrice } from '../prices.js';
import { showToast } from './toast.js';

const ALL_VIEWS = ['home', 'ticker', 'metrics', 'universo', 'stocks', 'orders', 'config'];

export function navigate(view) {
  ALL_VIEWS.forEach((v) => {
    document.getElementById(`view-${v}`)?.classList.add('hide');
    const btn = document.getElementById(`nav-${v}`);
    if (btn) { btn.classList.remove('tab-active', 'text-black'); btn.classList.add('text-gray-500'); }
  });
  document.getElementById(`view-${view}`)?.classList.remove('hide');
  const activeBtn = document.getElementById(`nav-${view}`);
  if (activeBtn) { activeBtn.classList.add('tab-active', 'text-black'); activeBtn.classList.remove('text-gray-500'); }

  if (view === 'home') updateHomeUI();
  if (view === 'metrics') updateMetricsUI();
  if (view === 'universo') updateUniversoUI();
  if (view === 'stocks') updateStocksUI();
  if (view === 'orders') updateOrdersUI();
}

export function updateTickerBackButton() {
  const backBtn = document.getElementById('ticker-back-button');
  if (!backBtn) return;
  const labels = {
    'portfolio-home': '← Volver al portafolio',
    universo: '← Volver a Universo',
    stocks: '← Volver a Stocks',
  };
  backBtn.innerText = labels[state.tickerNavigationContext.source] || '← Volver al Home';
}

export function openTickerView(ticker) {
  state.currentTickerView = ticker;
  updateTickerUI(ticker);
  navigate('ticker');
}

export function openTickerFromPortfolio(ticker) {
  state.tickerNavigationContext.source = 'portfolio-home';
  state.tickerNavigationContext.homeScrollY = window.scrollY || 0;
  openTickerView(ticker);
}

export function openTickerFromUniverso(ticker) {
  state.tickerNavigationContext.source = 'universo';
  openTickerView(ticker);
}

export function openTickerFromStocks(ticker) {
  state.tickerNavigationContext.source = 'stocks';
  openTickerView(ticker);
}

export function goBackFromTicker() {
  const { source } = state.tickerNavigationContext;
  if (source === 'portfolio-home') {
    navigate('home');
    requestAnimationFrame(() => window.scrollTo({ top: state.tickerNavigationContext.homeScrollY, behavior: 'auto' }));
  } else if (source === 'universo') {
    navigate('universo');
  } else if (source === 'stocks') {
    navigate('stocks');
  } else {
    navigate('home');
  }
}

// ─── Search ───────────────────────────────────────────────────────────────────

export function closeSearchSuggestions() {
  state.searchSuggestions = [];
  state.activeSearchSuggestionIndex = -1;
  const el = document.getElementById('global-search-suggestions');
  if (el) { el.innerHTML = ''; el.classList.add('hide'); }
}

function getTickerSuggestions(query) {
  const q = (query || '').trim().toUpperCase();
  if (!q) return [];
  const tickers = Object.keys(state.latestPrices || {});
  const startsWith = [], contains = [];
  tickers.forEach((t) => {
    const up = t.toUpperCase();
    if (up.startsWith(q)) startsWith.push(t);
    else if (up.includes(q)) contains.push(t);
  });
  startsWith.sort((a, b) => a.localeCompare(b));
  contains.sort((a, b) => a.localeCompare(b));
  return [...startsWith, ...contains].slice(0, 8);
}

function renderSearchSuggestions(matches) {
  const el = document.getElementById('global-search-suggestions');
  if (!el) return;
  state.searchSuggestions = matches;
  if (!matches.length) { closeSearchSuggestions(); return; }
  if (state.activeSearchSuggestionIndex >= matches.length) state.activeSearchSuggestionIndex = 0;

  el.innerHTML = matches.map((ticker, idx) => `
    <button type="button" onclick="window.__nav.selectTickerSuggestion('${ticker}')"
      class="w-full text-left px-4 py-3 text-sm transition-colors ${idx === state.activeSearchSuggestionIndex ? 'bg-gray-100 text-black' : 'text-gray-600 hover:bg-gray-50 hover:text-black'}">
      ${ticker}
    </button>`).join('');
  el.classList.remove('hide');
}

export function selectTickerSuggestion(ticker) {
  if (!ticker) return;
  const input = document.getElementById('global-search');
  if (input) input.value = ticker;
  closeSearchSuggestions();
  state.tickerNavigationContext.source = null;
  state.tickerNavigationContext.homeScrollY = 0;
  openTickerView(ticker);
}

export function handleSearchInput(event) {
  const query = event.target.value || '';
  state.ordersFilterQuery = query;
  if (!document.getElementById('view-orders')?.classList.contains('hide')) updateOrdersUI();
  const matches = getTickerSuggestions(query);
  state.activeSearchSuggestionIndex = matches.length ? 0 : -1;
  renderSearchSuggestions(matches);
}

export function handleSearchKeydown(event) {
  const matches = state.searchSuggestions || [];
  if (event.key === 'ArrowDown') {
    if (!matches.length) return;
    event.preventDefault();
    state.activeSearchSuggestionIndex = state.activeSearchSuggestionIndex < matches.length - 1 ? state.activeSearchSuggestionIndex + 1 : 0;
    renderSearchSuggestions(matches);
  } else if (event.key === 'ArrowUp') {
    if (!matches.length) return;
    event.preventDefault();
    state.activeSearchSuggestionIndex = state.activeSearchSuggestionIndex > 0 ? state.activeSearchSuggestionIndex - 1 : matches.length - 1;
    renderSearchSuggestions(matches);
  } else if (event.key === 'Escape') {
    closeSearchSuggestions();
  } else if (event.key === 'Enter' && event.target.value.trim() !== '') {
    event.preventDefault();
    const exact = event.target.value.trim().toUpperCase();
    const active = state.activeSearchSuggestionIndex >= 0 ? matches[state.activeSearchSuggestionIndex] : null;
    if (active) { selectTickerSuggestion(active); return; }
    if (Number.isFinite(getCurrentSpotPrice(exact))) { selectTickerSuggestion(exact); return; }
    if (matches.length > 0) { selectTickerSuggestion(matches[0]); return; }
    showToast('Ticker no encontrado en el universo de precios.', 'warning');
  }
}

export function sortPortfolio(column) {
  if (sortState.column === column) sortState.descending = !sortState.descending;
  else { sortState.column = column; sortState.descending = true; }
  updateHomeUI();
}
