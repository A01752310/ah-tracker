/**
 * app.js — Application entry point.
 *
 * Imports all modules, wires global window handlers for Firebase callbacks,
 * exposes API functions referenced from HTML (onclick attributes → window.__nav, etc.),
 * and runs the initial UI setup.
 *
 * Module dependency graph summary:
 *   app.js
 *   ├── firebase.js         (auth + Firestore)
 *   ├── sheets.js           (Google Sheets price overlay)
 *   ├── portfolio.js        (recalculatePortfolio, buildTimeSeries)
 *   ├── operations.js       (normalize, buildPayload)
 *   ├── prices.js           (getCurrentSpotPrice, etc.)
 *   ├── state.js            (state, charts, sortState)
 *   ├── utils.js            (formatC, helpers)
 *   └── ui/
 *       ├── auth.js         (updateAuthUI, setAuthStatusMessage)
 *       ├── toast.js        (showToast, showConfirmModal, resolveConfirmModal)
 *       ├── navigation.js   (navigate, openTickerView, search, sortPortfolio)
 *       ├── home.js         (updateHomeUI)
 *       ├── orders.js       (updateOrdersUI, openEditOpModal)
 *       ├── trading.js      (openTradeModal, calcTradeTotal, executeTrade, saveEditedOperation)
 *       ├── metrics.js      (updateMetricsUI)
 *       ├── universo.js     (updateUniversoUI)
 *       ├── stocks.js       (updateStocksUI, renderStocksList)
 *       ├── ticker.js       (updateTickerUI)
 *       ├── charts.js       (renderHomeChart, updateChartPeriod, etc.)
 *       ├── config.js       (saveConfig, downloadOps, handleOpsUpload, resetOperationsInFirestore)
 *       └── refresh.js      (refreshOperationsDependentUI, refreshUIAfterPriceOverlay)
 */

import './styles/main.css';

import { state, TRACKER_VERSION } from './scripts/state.js';
import { recalculatePortfolio } from './scripts/portfolio.js';
import { normalizeOperationRecord } from './scripts/operations.js';
import { getOperationSortValue } from './scripts/utils.js';

// ── UI modules ────────────────────────────────────────────────────────────────
import { updateAuthUI, setAuthStatusMessage, signInWithGoogle, signOutFromDashboard } from './scripts/ui/auth.js';
import { showToast, hideToast, showConfirmModal, resolveConfirmModal, closeModal } from './scripts/ui/toast.js';
import {
  navigate, sortPortfolio, closeSearchSuggestions,
  openTickerFromPortfolio, openTickerFromUniverso, openTickerFromStocks,
  goBackFromTicker, handleSearchInput, handleSearchKeydown, selectTickerSuggestion,
  updateTickerBackButton,
} from './scripts/ui/navigation.js';
import { updateHomeUI } from './scripts/ui/home.js';
import { updateOrdersUI, openEditOpModal } from './scripts/ui/orders.js';
import { openTradeModal, calcTradeTotal, executeTrade, saveEditedOperation } from './scripts/ui/trading.js';
import { updateMetricsUI } from './scripts/ui/metrics.js';
import { updateUniversoUI } from './scripts/ui/universo.js';
import { updateStocksUI, renderStocksList } from './scripts/ui/stocks.js';
import { updateChartPeriod } from './scripts/ui/charts.js';
import {
  saveConfig, downloadOps, handleOpsUpload, resetOperationsInFirestore,
  refreshPricesManually, updateRefreshPricesButtonUI,
} from './scripts/ui/config.js';
import { refreshOperationsDependentUI } from './scripts/ui/refresh.js';
import { refreshPricesFromSheetOnly, startGoogleSheetAutoRefresh } from './scripts/sheets.js';

// ── Firebase callbacks (called by firebase.js via window.handle*) ─────────────
window.handleFirebaseModuleReady = function () {
  state.isFirebaseReady = true;
  updateAuthUI();
  setAuthStatusMessage('Inicia sesión para cargar y guardar órdenes.', 'warning');
};

window.handleFirebaseSignedIn = function (user) {
  state.authUser = user || null;
  updateAuthUI();
  setAuthStatusMessage(`Sesión iniciada como ${state.authUser?.email || 'usuario autenticado'}. Sincronizando órdenes...`, 'neutral');
};

window.handleFirebaseSignedOut = function () {
  state.authUser = null;
  state.operations = [];
  updateAuthUI();
  setAuthStatusMessage('Inicia sesión para cargar y guardar órdenes.', 'warning');
  refreshOperationsDependentUI();
};

window.handleFirebaseAuthError = function (message, error) {
  console.error(message, error);
  setAuthStatusMessage(message, 'danger');
};

window.handleFirestoreOperationsSnapshot = function (rawOps) {
  const normalized = (Array.isArray(rawOps) ? rawOps : [])
    .map((op) => normalizeOperationRecord(op, op?.id || null))
    .sort((a, b) => getOperationSortValue(a) - getOperationSortValue(b));

  state.operations = normalized;
  recalculatePortfolio();
  refreshOperationsDependentUI();
  setAuthStatusMessage(`Firestore sincronizado. ${state.operations.length} órdenes cargadas.`, 'success');
};

window.handleFirestoreSyncError = function (message, error) {
  console.error(message, error);
  setAuthStatusMessage(message, 'danger');
};

// ── Global API surface (used by HTML onclick / data attributes) ────────────────
// Group by concern so HTML can call window.__nav.navigate('home') etc.
window.__nav = {
  navigate, sortPortfolio,
  openTickerFromPortfolio, openTickerFromUniverso, openTickerFromStocks,
  goBackFromTicker, selectTickerSuggestion,
};

window.__trade = { openTradeModal, calcTradeTotal, executeTrade, saveEditedOperation };
window.__orders = { openEditOpModal };
window.__config = { saveConfig, downloadOps, handleOpsUpload, resetOperationsInFirestore };
window.__auth = { signInWithGoogle, signOutFromDashboard };
window.__toast = { hideToast, resolveConfirmModal, closeModal };
window.__charts = { updateChartPeriod };
window.__universo = { updateUniversoUI };
window.__stocks = { renderStocksList };
window.__prices = { refreshPricesManually };
window.__search = { handleSearchInput, handleSearchKeydown };

// ── Bootstrap ─────────────────────────────────────────────────────────────────
document.addEventListener('click', (event) => {
  const container = document.getElementById('global-search-container');
  if (container && !container.contains(event.target)) {
    closeSearchSuggestions();
  }
});

// Restore saved Sheet URL in config input before Firebase loads
const sheetInput = document.getElementById('cfg-sheet-url');
if (sheetInput) sheetInput.value = state.googleSheetCsvUrl;

// Tracker version label
const versionLabel = document.getElementById('tracker-version-label');
if (versionLabel) versionLabel.innerText = `Versión del tracker: ${TRACKER_VERSION}`;

// Initial UI state
updateAuthUI();
setAuthStatusMessage(state.authStatusMessage, state.authStatusTone);
updateRefreshPricesButtonUI();
updateTickerBackButton();
startGoogleSheetAutoRefresh();
refreshPricesFromSheetOnly();
updateHomeUI();

// Load Firebase module last (it will fire handleFirebaseModuleReady when ready)
import('./scripts/firebase.js');
