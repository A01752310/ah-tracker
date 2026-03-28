/**
 * ui/toast.js — Tracker toast notification + confirmation modal logic.
 */

let trackerToastTimeoutId = null;
let confirmModalResolver = null;

export function showToast(message, type = 'info', duration = 4000) {
  const toast = document.getElementById('tracker-toast');
  const card = document.getElementById('tracker-toast-card');
  const icon = document.getElementById('tracker-toast-icon');
  const messageEl = document.getElementById('tracker-toast-message');
  if (!toast || !card || !icon || !messageEl) return;

  const styles = {
    info:    { card: 'border-sky-200 bg-white',   icon: 'text-sky-600',   symbol: 'i' },
    success: { card: 'border-green-200 bg-white',  icon: 'text-green-600', symbol: '✓' },
    warning: { card: 'border-amber-200 bg-white',  icon: 'text-amber-600', symbol: '!' },
    error:   { card: 'border-red-200 bg-white',    icon: 'text-red-600',   symbol: '!' },
  };
  const style = styles[type] || styles.info;

  card.className = `min-w-[280px] max-w-sm rounded-2xl border shadow-2xl px-4 py-3 ${style.card}`;
  icon.className = `mt-0.5 text-sm font-bold ${style.icon}`;
  icon.innerText = style.symbol;
  messageEl.innerText = message;
  toast.classList.remove('hide');

  if (trackerToastTimeoutId) { clearTimeout(trackerToastTimeoutId); trackerToastTimeoutId = null; }
  if (duration > 0) {
    trackerToastTimeoutId = window.setTimeout(() => hideToast(), duration);
  }
}

export function hideToast() {
  const toast = document.getElementById('tracker-toast');
  if (toast) toast.classList.add('hide');
  if (trackerToastTimeoutId) { clearTimeout(trackerToastTimeoutId); trackerToastTimeoutId = null; }
}

export function showConfirmModal({ title = 'Confirmar acción', message = '', confirmText = 'Confirmar', cancelText = 'Cancelar' } = {}) {
  const modal = document.getElementById('confirm-modal');
  const titleEl = document.getElementById('confirm-modal-title');
  const messageEl = document.getElementById('confirm-modal-message');
  const confirmBtn = document.getElementById('confirm-modal-confirm');
  const cancelBtn = document.getElementById('confirm-modal-cancel');
  if (!modal || !titleEl || !messageEl || !confirmBtn || !cancelBtn) return Promise.resolve(false);

  titleEl.innerText = title;
  messageEl.innerText = message;
  confirmBtn.innerText = confirmText;
  cancelBtn.innerText = cancelText;
  modal.classList.remove('hide');

  return new Promise((resolve) => { confirmModalResolver = resolve; });
}

export function resolveConfirmModal(result) {
  const modal = document.getElementById('confirm-modal');
  if (modal) modal.classList.add('hide');
  if (confirmModalResolver) {
    const res = confirmModalResolver;
    confirmModalResolver = null;
    res(result);
  }
}

export function closeModal(id) {
  document.getElementById(id)?.classList.add('hide');
}
