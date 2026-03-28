/**
 * ui/orders.js — Orders table rendering (home summary + full orders view).
 */

import { state } from '../state.js';
import { getOperationExecutionPrice } from '../prices.js';
import { formatC, getSortedOperationsForDisplay, formatOperationExecutionTime } from '../utils.js';

export function renderOrdersTable(targetElementId, options = {}) {
  const {
    includeExecutionTime = false,
    includeExecutorEmail = false,
    includeEditAction = true,
  } = options;

  const tbody = document.getElementById(targetElementId);
  if (!tbody) return;

  const filterQuery = (state.ordersFilterQuery || '').trim().toUpperCase();
  const operations = getSortedOperationsForDisplay(state.operations).filter((op) => {
    if (!filterQuery) return true;
    return [op.ticker || '', op.side || '', op.createdByEmail || '']
      .some((v) => String(v).toUpperCase().includes(filterQuery));
  });

  if (!operations.length) {
    const colspan = 5 + (includeExecutionTime ? 1 : 0) + (includeExecutorEmail ? 1 : 0) + (includeEditAction ? 1 : 0);
    tbody.innerHTML = `<tr><td colspan="${colspan}" class="py-6 text-center text-gray-500">No hay órdenes registradas.</td></tr>`;
    return;
  }

  tbody.innerHTML = operations.map((op) => {
    const shares = op.shares !== undefined ? op.shares : op.delta_weight_pct * 100;
    const price = getOperationExecutionPrice(op);
    const execTimeCell = includeExecutionTime ? `<td class="py-2">${formatOperationExecutionTime(op)}</td>` : '';
    const emailCell = includeExecutorEmail ? `<td class="py-2">${op.createdByEmail || '-'}</td>` : '';
    const actionCell = includeEditAction
      ? `<td class="py-2 text-right"><button onclick="window.__orders.openEditOpModal(${op.originalIndex})" class="text-xs bg-gray-200 hover:bg-gray-300 px-3 py-1 rounded transition">Editar</button></td>`
      : '';

    return `
      <tr class="border-b last:border-0 hover:bg-gray-50">
        <td class="py-2">${op.execution_date || '-'}</td>
        ${execTimeCell}
        <td class="py-2 font-semibold text-gray-800">${op.ticker}</td>
        <td class="py-2 ${op.side === 'BUY' ? 'text-blue-600' : 'text-red-600'} font-bold">${op.side}</td>
        <td class="py-2">${Number(shares).toFixed(4)}</td>
        <td class="py-2">${typeof price === 'number' ? formatC(price) : '-'}</td>
        ${emailCell}
        ${actionCell}
      </tr>`;
  }).join('');
}

export function updateOrdersUI() {
  renderOrdersTable('orders-view-table', {
    includeExecutionTime: true,
    includeExecutorEmail: true,
    includeEditAction: true,
  });
}

export function openEditOpModal(index) {
  const op = state.operations[index];
  if (!op) return;

  document.getElementById('edit-op-index').value = index;
  document.getElementById('edit-op-doc-id').value = op.id || '';
  document.getElementById('edit-op-ticker').value = op.ticker;
  document.getElementById('edit-op-date').value = op.execution_date;
  document.getElementById('edit-op-side').value = op.side;
  document.getElementById('edit-op-shares').value = op.shares !== undefined ? op.shares : op.delta_weight_pct * 1000;
  document.getElementById('edit-op-price').value = getOperationExecutionPrice(op) ?? 0;

  document.getElementById('edit-op-modal')?.classList.remove('hide');
}
