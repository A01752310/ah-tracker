/**
 * operations.js — Operation record normalization and Firestore payload building.
 * These are pure data transformation functions; no DOM access.
 */

import { toFiniteNumber, parseOptionalNumericField, getTimestampMillis, getOperationExecutionDate } from './utils.js';
import { getHistoricalPriceForDate } from './prices.js';

export function normalizeOperationRecord(rawOperation, fallbackId = null) {
  const raw = rawOperation && typeof rawOperation === 'object' ? rawOperation : {};
  const tradeDate = (raw.tradeDate || raw.execution_date || raw.decision_date || '').trim();
  const shares = parseOptionalNumericField(raw.shares ?? raw.quantity);
  const execPrice = parseOptionalNumericField(raw.execPrice ?? raw.price);
  const createdAtMs = getTimestampMillis(raw.createdAt);
  const hasExplicitShares = raw.shares !== undefined || raw.quantity !== undefined;

  return {
    ...raw,
    id: raw.id || fallbackId || null,
    ticker: (raw.ticker || '').toUpperCase(),
    side: (raw.side || 'BUY').toUpperCase(),
    ...(shares !== undefined ? { shares } : {}),
    ...(execPrice !== undefined ? { execPrice } : {}),
    hasExplicitShares,
    tradeDate,
    decision_date: raw.decision_date || tradeDate,
    execution_date: raw.execution_date || tradeDate,
    delta_weight_pct: toFiniteNumber(raw.delta_weight_pct, 0),
    composite_score: toFiniteNumber(raw.composite_score, 0),
    quality_score: toFiniteNumber(raw.quality_score, 0),
    momentum_score: toFiniteNumber(raw.momentum_score, 0),
    alpharank_score: toFiniteNumber(raw.alpharank_score, 0),
    createdAt: raw.createdAt || null,
    createdAtMs,
  };
}

export function buildFirestoreOperationPayload(operationInput) {
  const normalized = normalizeOperationRecord(operationInput);
  const raw = operationInput && typeof operationInput === 'object' ? operationInput : {};
  const payload = {
    ...raw,
    ticker: normalized.ticker,
    side: normalized.side,
    decision_date: normalized.decision_date,
    execution_date: normalized.execution_date,
  };

  delete payload.id;
  delete payload.createdAtMs;
  delete payload.localImportKey;
  delete payload.quantity;
  delete payload.price;
  delete payload.tradeDate;

  if (normalized.shares !== undefined) payload.shares = normalized.shares;
  else delete payload.shares;

  if (normalized.execPrice !== undefined) payload.execPrice = normalized.execPrice;
  else delete payload.execPrice;

  if (raw.delta_weight_pct !== undefined || normalized.delta_weight_pct !== 0)
    payload.delta_weight_pct = normalized.delta_weight_pct;
  else delete payload.delta_weight_pct;

  if (raw.composite_score !== undefined || normalized.composite_score !== 0)
    payload.composite_score = normalized.composite_score;
  if (raw.quality_score !== undefined || normalized.quality_score !== 0)
    payload.quality_score = normalized.quality_score;
  if (raw.momentum_score !== undefined || normalized.momentum_score !== 0)
    payload.momentum_score = normalized.momentum_score;
  if (raw.alpharank_score !== undefined || normalized.alpharank_score !== 0)
    payload.alpharank_score = normalized.alpharank_score;

  if (normalized.createdAt) payload.createdAt = normalized.createdAt;

  return payload;
}
