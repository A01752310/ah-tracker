/**
 * ui/trading.js — Trade modal (new order) and edit operation modal logic.
 */

import { state } from '../state.js';
import { getCurrentSpotPrice } from '../prices.js';
import { formatC } from '../utils.js';
import { buildFirestoreOperationPayload, normalizeOperationRecord } from '../operations.js';
import { getOperationExecutionPrice } from '../prices.js';
import { showToast, closeModal } from './toast.js';
import { requireAuthenticatedUser, getFirebaseBridge } from './auth.js';
import { refreshOperationsDependentUI } from './refresh.js';

const modalState = { side: '', ticker: '' };

export function openTradeModal(side) {
  if (!requireAuthenticatedUser('ejecutar órdenes')) return;

  modalState.side = side;
  modalState.ticker = state.currentTickerView;
  const price = getCurrentSpotPrice(modalState.ticker) || 0;

  document.getElementById('modal-title').innerText = side === 'BUY' ? 'Comprar Acción' : 'Vender Acción';
  document.getElementById('modal-ticker').innerText = modalState.ticker;
  document.getElementById('modal-price').innerText = formatC(price);
  document.getElementById('modal-shares').value = '';
  document.getElementById('modal-available').innerText = side === 'BUY'
    ? `Efectivo: ${formatC(state.cash)}`
    : `Títulos: ${(state.holdings[modalState.ticker]?.shares || 0).toFixed(4)}`;
  document.getElementById('modal-comm').innerText = '$0.00';
  document.getElementById('modal-total').innerText = '$0.00';
  document.getElementById('trade-modal')?.classList.remove('hide');
}

export function calcTradeTotal() {
  const shares = parseFloat(document.getElementById('modal-shares').value) || 0;
  const price = getCurrentSpotPrice(modalState.ticker) || 0;
  const subtotal = shares * price;
  document.getElementById('modal-comm').innerText = formatC(subtotal * state.commission);
  document.getElementById('modal-total').innerText = formatC(subtotal + subtotal * state.commission);
}

export async function executeTrade() {
  if (!requireAuthenticatedUser('ejecutar órdenes')) return;

  const shares = parseFloat(document.getElementById('modal-shares').value);
  if (!shares || shares <= 0) { showToast('Número válido de títulos requerido', 'warning'); return; }

  const price = getCurrentSpotPrice(modalState.ticker) || 0;
  const bridge = getFirebaseBridge();
  if (!bridge?.createOperation) { showToast('Firebase todavía se está inicializando.', 'warning'); return; }

  const d = new Date();
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const payload = buildFirestoreOperationPayload({
    decision_date: today, execution_date: today,
    ticker: modalState.ticker, side: modalState.side, shares, execPrice: price, delta_weight_pct: 0,
  });

  try {
    await bridge.createOperation(payload);
    closeModal('trade-modal');
    showToast('Orden guardada en Firestore. El tracker se actualizará con el snapshot remoto.', 'success', 5000);
  } catch (error) {
    console.error('Failed to add operation:', error);
    showToast('No fue posible guardar la orden en Firestore.', 'error');
  }
}

export async function saveEditedOperation() {
  const index = parseInt(document.getElementById('edit-op-index').value, 10);
  const docId = document.getElementById('edit-op-doc-id').value;
  const existing = state.operations[index];
  if (!existing) return;

  const updated = normalizeOperationRecord({
    ...existing,
    id: docId || existing.id || null,
    execution_date: document.getElementById('edit-op-date').value,
    decision_date: document.getElementById('edit-op-date').value,
    side: document.getElementById('edit-op-side').value,
    shares: parseFloat(document.getElementById('edit-op-shares').value),
    execPrice: parseFloat(document.getElementById('edit-op-price').value),
  });

  if (updated.id) {
    if (!requireAuthenticatedUser('editar órdenes en Firestore')) return;
    const bridge = getFirebaseBridge();
    if (!bridge?.updateOperation) { showToast('Firebase todavía se está inicializando.', 'warning'); return; }
    try {
      await bridge.updateOperation(updated.id, buildFirestoreOperationPayload(updated));
      closeModal('edit-op-modal');
      showToast('Los cambios se guardaron correctamente en Firestore.', 'success');
    } catch (error) {
      console.error('Failed to update operation:', error);
      showToast('No fue posible guardar los cambios en Firestore.', 'error');
    }
    return;
  }

  state.operations[index] = updated;
  closeModal('edit-op-modal');
  refreshOperationsDependentUI();
  showToast('La operación importada se actualizó solo en memoria. Firestore sigue siendo la fuente principal.', 'warning', 5000);
}
