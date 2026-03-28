/**
 * ui/auth.js — Firebase auth UI updates and auth guard helpers.
 */

import { state } from '../state.js';
import { FIREBASE_AUTH_REQUIRED_MESSAGE } from '../state.js';
import { showToast } from './toast.js';

export function setAuthStatusMessage(message, tone = 'neutral') {
  state.authStatusMessage = message;
  state.authStatusTone = tone;

  const banner = document.getElementById('auth-status-banner');
  const text = document.getElementById('auth-status-text');
  if (!banner || !text) return;

  const toneClasses = {
    neutral: { banner: 'bg-white border-gray-200',         text: 'text-gray-600' },
    success: { banner: 'bg-green-50 border-green-200',     text: 'text-green-700' },
    warning: { banner: 'bg-amber-50 border-amber-200',     text: 'text-amber-700' },
    danger:  { banner: 'bg-red-50 border-red-200',         text: 'text-red-700' },
  };
  const resolved = toneClasses[tone] || toneClasses.neutral;
  banner.className = `border rounded-2xl px-4 py-3 shadow-sm ${resolved.banner}`;
  text.className = `text-sm ${resolved.text}`;
  text.innerText = message;
}

export function updateAuthUI() {
  const emailEl = document.getElementById('auth-user-email');
  const loginBtn = document.getElementById('login-button');
  const logoutBtn = document.getElementById('logout-button');

  if (emailEl) {
    emailEl.innerText = state.authUser?.email || '';
    emailEl.classList.toggle('hide', !state.authUser?.email);
  }
  if (loginBtn) {
    loginBtn.disabled = !state.isFirebaseReady;
    loginBtn.innerText = state.isFirebaseReady ? 'Iniciar sesión con Google' : 'Inicializando...';
    loginBtn.classList.toggle('hide', !!state.authUser);
  }
  if (logoutBtn) {
    logoutBtn.classList.toggle('hide', !state.authUser);
  }
}

export function isAuthenticatedForOperations() {
  return !!state.authUser;
}

export function requireAuthenticatedUser(actionLabel = 'guardar órdenes') {
  if (isAuthenticatedForOperations()) return true;
  setAuthStatusMessage(FIREBASE_AUTH_REQUIRED_MESSAGE, 'warning');
  showToast(`Inicia sesión con Google para ${actionLabel}.`, 'warning');
  return false;
}

export function getFirebaseBridge() {
  return window.firebaseAuthBridge || null;
}

export async function signInWithGoogle() {
  const bridge = getFirebaseBridge();
  if (!bridge?.signInWithGoogle) {
    showToast('Firebase todavía se está inicializando. Intenta nuevamente en unos segundos.', 'warning');
    return;
  }
  await bridge.signInWithGoogle();
}

export async function signOutFromDashboard() {
  const bridge = getFirebaseBridge();
  if (!bridge?.signOutFromDashboard) return;
  await bridge.signOutFromDashboard();
}
