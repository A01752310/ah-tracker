/**
 * ui/refresh.js — Coordinates which views to re-render after price or operation changes.
 * Avoids circular dependencies by importing from leaf UI modules.
 */

import { state } from '../state.js';
import { recalculatePortfolio } from '../portfolio.js';
import { updateHomeUI } from './home.js';
import { updateMetricsUI } from './metrics.js';
import { updateUniversoUI } from './universo.js';
import { updateStocksUI } from './stocks.js';
import { updateOrdersUI } from './orders.js';
import { updateTickerUI } from './ticker.js';

export function isViewVisible(view) {
  const el = document.getElementById(`view-${view}`);
  return !!el && !el.classList.contains('hide');
}

export function refreshOperationsDependentUI() {
  recalculatePortfolio();
    updateHomeUI();
    updateMetricsUI();
    updateUniversoUI();
    updateStocksUI();
    updateOrdersUI();

    if (state.currentTickerView && isViewVisible('ticker')) {
      updateTickerUI(state.currentTickerView);
    }
}

export function refreshUIAfterPriceOverlay(updatedTickers = []) {
  if (isViewVisible('home')) updateHomeUI();
  if (isViewVisible('metrics')) updateMetricsUI();
  if (isViewVisible('universo')) updateUniversoUI();
  if (isViewVisible('stocks')) updateStocksUI();

  if (
    isViewVisible('ticker') &&
    state.currentTickerView &&
    (updatedTickers.length === 0 || updatedTickers.includes(state.currentTickerView))
  ) {
    updateTickerUI(state.currentTickerView);
  }
}
