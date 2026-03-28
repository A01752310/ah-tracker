/**
 * utils.js — Pure utility / helper functions with no DOM or state dependencies.
 * Import these anywhere you need shared formatting or data helpers.
 */

// ─── Type helpers ─────────────────────────────────────────────────────────────

export function toFiniteNumber(value, fallback = 0) {
  const parsed = typeof value === 'number' ? value : parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function parseOptionalNumericField(value) {
  if (value === undefined || value === null || value === '') return undefined;
  const parsed = typeof value === 'number' ? value : parseFloat(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

// ─── Timestamp helpers ────────────────────────────────────────────────────────

export function getTimestampMillis(value) {
  if (typeof value?.toMillis === 'function') return value.toMillis();
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return value;
  if (value && typeof value.seconds === 'number') {
    return value.seconds * 1000 + Math.floor((value.nanoseconds || 0) / 1e6);
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

export function getOperationSortValue(operation) {
  const createdAtMs = getTimestampMillis(operation?.createdAt) ?? operation?.createdAtMs ?? null;
  if (Number.isFinite(createdAtMs)) return createdAtMs;

  const tradeDate = operation?.execution_date || operation?.tradeDate || operation?.decision_date || '';
  const parsedTradeDate = Date.parse(tradeDate);
  if (!Number.isNaN(parsedTradeDate)) return parsedTradeDate;

  return Number.MAX_SAFE_INTEGER;
}

// ─── Formatting ───────────────────────────────────────────────────────────────

export function formatC(val) {
  return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(val);
}

// ─── Operation helpers ────────────────────────────────────────────────────────

export function getOperationExecutionDate(operation) {
  return operation?.execution_date || operation?.tradeDate || operation?.decision_date || '';
}

export function formatOperationExecutionTime(operation) {
  const ms = getTimestampMillis(operation?.createdAt);
  if (!Number.isFinite(ms)) return '-';
  return new Date(ms).toLocaleTimeString('es-MX', {
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  });
}

export function getSortedOperationsForDisplay(operations) {
  return operations
    .map((op, index) => ({ ...op, originalIndex: index }))
    .sort((a, b) => getOperationSortValue(b) - getOperationSortValue(a));
}
