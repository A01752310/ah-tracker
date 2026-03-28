/**
 * ui/ticker.js — Single ticker detail view.
 */

import { state } from '../state.js';
import { getCurrentSpotPrice } from '../prices.js';
import { formatC } from '../utils.js';
import { updateTickerBackButton } from './navigation.js';
import { renderTickerChart } from './charts.js';

export function updateTickerUI(ticker) {
  document.getElementById('t-name').innerText = ticker;
  updateTickerBackButton();
  const price = getCurrentSpotPrice(ticker) || 0;
  document.getElementById('t-price').innerText = formatC(price);
  renderTickerChart(ticker);
}
