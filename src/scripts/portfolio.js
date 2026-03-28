/**
 * portfolio.js — Core portfolio calculation logic.
 * Computes holdings, cash, and the time series for charting & metrics.
 */

import { state } from './state.js';
import { getOperationExecutionPrice, getHistoricalPriceForDate, getCurrentSpotPrice } from './prices.js';

export function recalculatePortfolio() {
  state.cash = state.capital;
  state.holdings = {};

  const sortedOps = [...state.operations].sort(
    (a, b) => new Date(a.execution_date) - new Date(b.execution_date),
  );

  sortedOps.forEach((op) => {
    const { ticker, side } = op;
    const execPrice =
      getOperationExecutionPrice(op) ?? getHistoricalPriceForDate(ticker, op.execution_date) ?? getCurrentSpotPrice(ticker) ?? 100;

    const simulatedShares = op.hasExplicitShares
      ? (op.shares !== undefined ? op.shares : 0)
      : Math.abs((state.capital * (op.delta_weight_pct / 100)) / execPrice);

    const gross = simulatedShares * execPrice;
    const comm = gross * state.commission;

    if (!state.holdings[ticker]) state.holdings[ticker] = { shares: 0, cost_basis: 0 };

    if (side === 'BUY') {
      const prevTotal = state.holdings[ticker].shares * state.holdings[ticker].cost_basis;
      state.holdings[ticker].shares += simulatedShares;
      state.holdings[ticker].cost_basis = (prevTotal + gross) / state.holdings[ticker].shares;
      state.cash -= gross + comm;
    } else if (side === 'SELL') {
      state.holdings[ticker].shares -= simulatedShares;
      if (state.holdings[ticker].shares <= 0.0001) delete state.holdings[ticker];
      state.cash += gross - comm;
    }
  });
}

export function buildTimeSeries() {
  if (!state.operations.length && !Object.keys(state.pricesMap).length) return null;

  const allDates = new Set();
  for (const t in state.pricesMap) for (const d in state.pricesMap[t]) allDates.add(d);
  const sortedDates = Array.from(allDates).sort();
  if (!sortedDates.length) return null;

  const dates = [], portValues = [], benchValues = [];
  let currentCash = state.capital;
  const currentShares = {};
  let opIndex = 0;
  let benchShares = 0;
  let initialMextracPrice = null;

  const sortedOps = [...state.operations].sort(
    (a, b) => new Date(a.execution_date) - new Date(b.execution_date),
  );

  for (const date of sortedDates) {
    while (opIndex < sortedOps.length && sortedOps[opIndex].execution_date <= date) {
      const op = sortedOps[opIndex];
      const { ticker, side } = op;
      const execPrice =
        getOperationExecutionPrice(op) ?? getHistoricalPriceForDate(ticker, date) ?? 100;
      const shares = op.hasExplicitShares
        ? (op.shares !== undefined ? op.shares : 0)
        : Math.abs((state.capital * (op.delta_weight_pct / 100)) / execPrice);
      const gross = shares * execPrice;
      const comm = gross * state.commission;

      if (!currentShares[ticker]) currentShares[ticker] = 0;
      if (side === 'BUY') { currentShares[ticker] += shares; currentCash -= gross + comm; }
      else if (side === 'SELL') { currentShares[ticker] -= shares; currentCash += gross - comm; }
      opIndex++;
    }

    let portValue = currentCash;
    for (const t in currentShares) {
      if (currentShares[t] > 0) {
        const price = getHistoricalPriceForDate(t, date);
        portValue += currentShares[t] * price;
      }
    }

    const mextracPrice = getHistoricalPriceForDate('MEXTRAC09.MX', date);
    let benchValue = state.capital;
    if (mextracPrice) {
      if (initialMextracPrice === null) {
        initialMextracPrice = mextracPrice;
        benchShares = state.capital / initialMextracPrice;
      }
      benchValue = benchShares * mextracPrice;
    }

    dates.push(date);
    portValues.push(portValue);
    benchValues.push(benchValue);
  }

  return { dates, port: portValues, bench: benchValues };
}
