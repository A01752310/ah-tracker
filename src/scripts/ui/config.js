/**
 * ui/config.js — Configuration view: save settings, load price/benchmark files,
 * JSON upload/download, and Firestore reset.
 */

import { state } from '../state.js';
import { persistGoogleSheetCsvUrl } from '../state.js';
import { showToast, showConfirmModal } from './toast.js';
import { requireAuthenticatedUser, getFirebaseBridge } from './auth.js';
import { navigate } from './navigation.js';
import { refreshPricesFromSheetOnly, startGoogleSheetAutoRefresh } from '../sheets.js';
import { recalculatePortfolio } from '../portfolio.js';
import { normalizeOperationRecord, buildFirestoreOperationPayload } from '../operations.js';

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = (e) => reject(e);
    reader.readAsText(file);
  });
}

function processPrices(data) {
  state.basePricesData = Array.isArray(data) ? data.map((item) => ({ ...item })) : [];
  state.pricesMap = {};
  state.latestPrices = {};
  data.sort((a, b) => new Date(a.date) - new Date(b.date));
  data.forEach((item) => {
    if (!state.pricesMap[item.ticker]) state.pricesMap[item.ticker] = {};
    state.pricesMap[item.ticker][item.date] = item.price;
    state.latestPrices[item.ticker] = item.price;
  });
}

function processBenchmark(data) {
  state.benchmark = {};
  data.forEach((item) => { state.benchmark[item.ticker] = item.bw; });
}

export function reloadBasePricesAndOverlay() {
  if (Array.isArray(state.basePricesData) && state.basePricesData.length > 0) {
    processPrices(state.basePricesData.map((item) => ({ ...item })));
  }
}

export function saveConfig() {
  state.capital = parseFloat(document.getElementById('cfg-capital').value);
  state.commission = parseFloat(document.getElementById('cfg-comm').value);
  state.riskFreeRate = parseFloat(document.getElementById('cfg-rfr').value);
  state.cash = state.capital;
  state.googleSheetCsvUrl = (document.getElementById('cfg-sheet-url')?.value || '').trim();
  persistGoogleSheetCsvUrl(state.googleSheetCsvUrl);

  const priceFile = document.getElementById('cfg-prices').files[0];
  const benchFile = document.getElementById('cfg-bench').files[0];
  const promises = [];

  if (priceFile) promises.push(readFile(priceFile).then((data) => processPrices(JSON.parse(data))));
  if (benchFile) promises.push(readFile(benchFile).then((data) => processBenchmark(JSON.parse(data))));

  Promise.all(promises)
    .then(() => {
      showToast(promises.length ? 'Archivos cargados. Recalculando portafolio...' : 'Configuración aplicada.', 'success');
      recalculatePortfolio();
      navigate('home');
      return refreshPricesFromSheetOnly();
    })
    .then(() => startGoogleSheetAutoRefresh())
    .catch((e) => showToast(`Error leyendo archivos: ${e}`, 'error', 5000));
}

export function downloadOps() {
  const ops = state.operations.map((op) => ({
    ...op,
    createdAt: Number.isFinite(op.createdAtMs) ? new Date(op.createdAtMs).toISOString() : null,
  }));
  const dataStr = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify(ops, null, 4))}`;
  const today = new Date();
  const dateStr = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}${String(today.getDate()).padStart(2, '0')}`;
  const a = document.createElement('a');
  a.href = dataStr;
  a.download = `operaciones${dateStr}.json`;
  a.click();
}

export async function handleOpsUpload(e) {
  const file = e.target.files[0];
  if (!file) return;
  if (!requireAuthenticatedUser('importar operaciones JSON a Firestore')) { e.target.value = ''; return; }

  const shouldReplace = await showConfirmModal({
    title: 'Reemplazar operaciones',
    message: '¿Quieres reemplazar todas las órdenes actuales en Firestore con las del archivo JSON?',
    confirmText: 'Reemplazar',
  });
  if (!shouldReplace) { e.target.value = ''; return; }

  try {
    const data = await readFile(file);
    const imported = JSON.parse(data);
    if (!Array.isArray(imported)) throw new Error('El archivo JSON debe contener un arreglo de operaciones.');

    const payloads = imported.map((op) => buildFirestoreOperationPayload({ ...op, id: null, createdAt: null, createdAtMs: null }));
    const bridge = getFirebaseBridge();
    if (!bridge?.replaceOperationsFromJson) { showToast('Firebase todavía se está inicializando.', 'warning'); return; }
    await bridge.replaceOperationsFromJson(payloads);
    showToast('Las operaciones del archivo JSON se importaron a Firestore.', 'success', 5000);
  } catch (error) {
    console.error('Failed to import operations JSON:', error);
    showToast(`No fue posible importar el archivo JSON: ${error.message || error}`, 'error', 6000);
  } finally {
    e.target.value = '';
  }
}

export async function resetOperationsInFirestore() {
  if (!requireAuthenticatedUser('resetear operaciones en Firestore')) return;

  const confirmed = await showConfirmModal({
    title: 'Resetear operaciones',
    message: '¿Seguro que quieres borrar todas las operaciones? Esta acción no se puede deshacer.',
    confirmText: 'Borrar todo',
  });
  if (!confirmed) return;

  const bridge = getFirebaseBridge();
  if (!bridge?.clearAllOperations) { showToast('Firebase todavía se está inicializando.', 'warning'); return; }

  try {
    await bridge.clearAllOperations();
    showToast('Se solicitó el borrado de todas las operaciones en Firestore.', 'success', 5000);
  } catch (error) {
    console.error('Failed to clear Firestore operations:', error);
    showToast('No fue posible borrar las operaciones en Firestore.', 'error');
  }
}

export function updateRefreshPricesButtonUI() {
  const button = document.getElementById('refresh-prices-button');
  if (!button) return;
  button.disabled = state.isRefreshingPrices;
  button.innerText = state.isRefreshingPrices ? 'Actualizando...' : '↻ Actualizar precios';
}

export async function refreshPricesManually() {
  if (state.isRefreshingPrices) return;
  state.isRefreshingPrices = true;
  updateRefreshPricesButtonUI();
  try {
    await refreshPricesFromSheetOnly();
  } catch (error) {
    console.error('Manual price refresh failed:', error);
  } finally {
    state.isRefreshingPrices = false;
    updateRefreshPricesButtonUI();
  }
}
