/**
 * state.js — Global application state.
 * This is the single source of truth for all runtime data.
 * Import `state` in any module that needs to read or write app data.
 */

// ─── Constants ────────────────────────────────────────────────────────────────
export const DEFAULT_GOOGLE_SHEET_CSV_URL = '';
export const GOOGLE_SHEET_CSV_STORAGE_KEY = 'alpha_horizon_google_sheet_csv_url';
export const GOOGLE_SHEET_AUTO_REFRESH_MS = 5 * 60 * 1000;
export const FIREBASE_AUTH_REQUIRED_MESSAGE = 'Inicia sesión para cargar y guardar órdenes.';
export const TRACKER_VERSION = 'v2026.03.27.04';

// ─── Helpers ──────────────────────────────────────────────────────────────────
function loadSavedGoogleSheetCsvUrl() {
  try {
    return localStorage.getItem(GOOGLE_SHEET_CSV_STORAGE_KEY) || DEFAULT_GOOGLE_SHEET_CSV_URL;
  } catch {
    return DEFAULT_GOOGLE_SHEET_CSV_URL;
  }
}

export function persistGoogleSheetCsvUrl(url) {
  try {
    if (url) localStorage.setItem(GOOGLE_SHEET_CSV_STORAGE_KEY, url);
    else localStorage.removeItem(GOOGLE_SHEET_CSV_STORAGE_KEY);
  } catch (e) {
    console.error('Unable to persist Google Sheet CSV URL:', e);
  }
}

// ─── State Object ─────────────────────────────────────────────────────────────
export const state = {
  capital: 10_000_000,
  cash: 10_000_000,
  commission: 0.00348,
  riskFreeRate: 0.07,
  prices: [],
  pricesMap: {},
  chartPeriod: 'ALL',
  latestPrices: {},
  benchmark: {},
  operations: [],
  holdings: {},
  currentTickerView: null,
  tickerNavigationContext: { source: null, homeScrollY: 0 },
  basePricesData: [],
  googleSheetCsvUrl: loadSavedGoogleSheetCsvUrl(),
  isRefreshingPrices: false,
  lastSheetSnapshotTs: null,
  lastSheetSnapshotLabel: null,
  authUser: null,
  isFirebaseReady: false,
  authStatusMessage: 'Inicializando Firebase...',
  authStatusTone: 'neutral',
  ordersFilterQuery: '',
  searchSuggestions: [],
  activeSearchSuggestionIndex: -1,
};

/** Shared Chart.js instances keyed by name  */
export const charts = {};

/** Sort state for the portfolio table */
export const sortState = { column: null, descending: true };
