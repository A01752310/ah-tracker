/**
 * prices.js — Price data access helpers.
 * All functions read from state.pricesMap and state.latestPrices.
 * No DOM access; pure data accessors.
 */

import { state } from './state.js';
import { parseOptionalNumericField, getOperationExecutionDate } from './utils.js';

export function getSortedHistoricalDatesForTicker(ticker) {
  const history = state.pricesMap[ticker];
  if (!history) return [];
  return Object.keys(history).sort();
}

export function getLatestHistoricalPrice(ticker) {
  const sortedDates = getSortedHistoricalDatesForTicker(ticker);
  if (!sortedDates.length) return null;
  const latestDate = sortedDates[sortedDates.length - 1];
  const p = state.pricesMap[ticker]?.[latestDate];
  return Number.isFinite(p) ? p : null;
}

/**
 * Returns the historical price for a ticker on or before dateStr.
 * Falls back to the most recent prior date when an exact match is missing.
 */
export function getHistoricalPriceForDate(ticker, dateStr) {
  if (!ticker || !dateStr) return null;
  const history = state.pricesMap[ticker];
  if (!history) return null;

  const exact = history[dateStr];
  if (Number.isFinite(exact)) return exact;

  let fallback = null;
  for (const d of Object.keys(history).sort()) {
    if (d > dateStr) break;
    const p = history[d];
    if (Number.isFinite(p)) fallback = p;
  }
  return fallback;
}

/**
 * Returns the current spot price for a ticker.
 * Prefers the live sheet overlay (latestPrices) over the historical record.
 */
export function getCurrentSpotPrice(ticker) {
  const latest = state.latestPrices[ticker];
  if (Number.isFinite(latest)) return latest;
  return getLatestHistoricalPrice(ticker);
}

/**
 * Returns the execution price for an operation.
 * Prefers the explicit execPrice, falls back to the historical price on the trade date.
 */
export function getOperationExecutionPrice(operation) {
  const explicit = parseOptionalNumericField(operation?.execPrice);
  if (explicit !== undefined) return explicit;
  return getHistoricalPriceForDate(operation?.ticker, getOperationExecutionDate(operation));
}
