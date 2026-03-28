/**
 * sheets.js — Google Sheets CSV price overlay.
 * Handles fetching, parsing, and applying the live price overlay from Google Sheets.
 */

import { state } from './state.js';
import { GOOGLE_SHEET_AUTO_REFRESH_MS } from './state.js';
import { refreshUIAfterPriceOverlay } from './ui/refresh.js';

let googleSheetCsvFetchPromise = null;
let googleSheetAutoRefreshIntervalId = null;

// ─── URL helpers ──────────────────────────────────────────────────────────────

export function getGoogleSheetCsvUrl() {
  return (state.googleSheetCsvUrl || '').trim();
}

// ─── Parsing ──────────────────────────────────────────────────────────────────

function parseSheetSnapshotMetadata(dateValue, timeValue) {
  const dateMatch = (dateValue || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const timeMatch = (timeValue || '').trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!dateMatch || !timeMatch) return null;

  const [, year, month, day] = dateMatch.map(Number);
  const [, hours, minutes, secs] = timeMatch.map(Number);
  const seconds = secs || 0;
  const d = new Date(year, month - 1, day, hours, minutes, seconds, 0);

  if (
    d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day ||
    d.getHours() !== hours || d.getMinutes() !== minutes || d.getSeconds() !== seconds
  ) return null;

  const pad = (n) => String(n).padStart(2, '0');
  return {
    snapshotKey: `${year}-${pad(month)}-${pad(day)}T${pad(hours)}:${pad(minutes)}:${pad(seconds)}`,
    snapshotTs: d.getTime(),
    snapshotLabel: `${year}-${pad(month)}-${pad(day)} ${pad(hours)}:${pad(minutes)}`,
  };
}

export function parseGoogleSheetCsv(text) {
  if (typeof text !== 'string' || text.trim() === '') throw new Error('Google Sheet CSV is empty.');
  const rows = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (rows.length < 3) throw new Error('Google Sheet CSV is incomplete.');

  const parseRow = (row) => row.split(',').map((c) => c.trim());
  const dateRow = parseRow(rows[0]);
  const timeRow = parseRow(rows[1]);
  const headerRow = parseRow(rows[2]);
  const snapshotMetadata = parseSheetSnapshotMetadata(dateRow[1] || '', timeRow[1] || '');

  if ((dateRow[0] || '').toUpperCase() !== 'FECHA' || (timeRow[0] || '').toUpperCase() !== 'HORA')
    throw new Error('Google Sheet CSV metadata rows are malformed.');
  if ((headerRow[0] || '').toUpperCase() !== 'TICKER' || (headerRow[1] || '').toUpperCase() !== 'PRECIO')
    throw new Error('Google Sheet CSV header row must be TICKER,PRECIO.');

  const prices = [];
  rows.slice(3).forEach((row) => {
    const [tickerRaw = '', priceRaw = ''] = parseRow(row);
    const ticker = tickerRaw.toUpperCase();
    const price = parseFloat(priceRaw.replace(/[^0-9.-]/g, ''));
    if (ticker && Number.isFinite(price)) prices.push({ ticker, price });
  });

  return {
    date: dateRow[1] || '',
    time: timeRow[1] || '',
    rows: prices,
    snapshotKey: snapshotMetadata?.snapshotKey || null,
    snapshotTs: snapshotMetadata?.snapshotTs ?? null,
    snapshotLabel: snapshotMetadata?.snapshotLabel || null,
  };
}

// ─── Overlay application ──────────────────────────────────────────────────────

export function applyPriceOverlayFromSheet(parsedData) {
  if (!parsedData || !Array.isArray(parsedData.rows) || !parsedData.rows.length) return [];
  const overlayKey = parsedData.snapshotKey;
  if (!overlayKey) return [];

  const updatedTickers = [];
  parsedData.rows.forEach(({ ticker, price }) => {
    if (!ticker || !Number.isFinite(price)) return;
    if (!state.pricesMap[ticker]) state.pricesMap[ticker] = {};
    state.pricesMap[ticker][overlayKey] = price;
    state.latestPrices[ticker] = price;
    updatedTickers.push(ticker);
  });
  return updatedTickers;
}

export function applySheetOverlayAndRefreshUI(parsedData) {
  if (!parsedData) return [];
  if (!Number.isFinite(parsedData.snapshotTs)) {
    console.warn('Ignoring Google Sheet snapshot with invalid timestamp.', parsedData);
    return [];
  }
  if (Number.isFinite(state.lastSheetSnapshotTs) && parsedData.snapshotTs < state.lastSheetSnapshotTs) {
    console.warn(`Ignoring stale sheet snapshot ${parsedData.snapshotLabel}.`);
    return [];
  }

  const updatedTickers = applyPriceOverlayFromSheet(parsedData);
  if (updatedTickers.length > 0) {
    state.lastSheetSnapshotTs = parsedData.snapshotTs;
    state.lastSheetSnapshotLabel = parsedData.snapshotLabel;
    refreshUIAfterPriceOverlay(updatedTickers);
  }
  return updatedTickers;
}

// ─── Fetching ─────────────────────────────────────────────────────────────────

export async function fetchGoogleSheetCsv() {
  const url = getGoogleSheetCsvUrl();
  if (!url) return null;
  if (googleSheetCsvFetchPromise) return googleSheetCsvFetchPromise;

  googleSheetCsvFetchPromise = (async () => {
    try {
      const requestUrl = `${url}${url.includes('?') ? '&' : '?'}_ts=${Date.now()}`;
      const response = await fetch(requestUrl, { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await response.text();
      return { parsedData: parseGoogleSheetCsv(text) };
    } catch (error) {
      console.error('Google Sheet CSV fetch failed:', error);
      return null;
    } finally {
      googleSheetCsvFetchPromise = null;
    }
  })();

  return googleSheetCsvFetchPromise;
}

export async function refreshPricesFromSheetOnly() {
  const result = await fetchGoogleSheetCsv();
  applySheetOverlayAndRefreshUI(result?.parsedData || null);
  return result;
}

export function startGoogleSheetAutoRefresh() {
  if (googleSheetAutoRefreshIntervalId) {
    clearInterval(googleSheetAutoRefreshIntervalId);
    googleSheetAutoRefreshIntervalId = null;
  }
  if (!getGoogleSheetCsvUrl()) return;
  googleSheetAutoRefreshIntervalId = window.setInterval(
    () => refreshPricesFromSheetOnly(),
    GOOGLE_SHEET_AUTO_REFRESH_MS,
  );
}
