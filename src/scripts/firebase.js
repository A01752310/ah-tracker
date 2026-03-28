/**
 * firebase.js — Firebase initialization and Firestore bridge.
 *
 * This module bootstraps Firebase, attaches auth listeners, and exposes
 * `window.firebaseAuthBridge` so the main app can call Firebase operations
 * without importing Firebase directly in every module.
 *
 * Callbacks (handleFirebase*) trigger global handlers defined in app.js.
 */

import { initializeApp } from 'firebase/app';
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged,
} from 'firebase/auth';
import {
  getFirestore, collection, addDoc, query, orderBy, onSnapshot,
  serverTimestamp, getDocs, doc, updateDoc, deleteDoc,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyBa2IY1p99KjM3PyEKwBNuttWkesqAZBNY',
  authDomain: 'alpha-horizon-tracker.firebaseapp.com',
  projectId: 'alpha-horizon-tracker',
  storageBucket: 'alpha-horizon-tracker.firebasestorage.app',
  messagingSenderId: '340804760364',
  appId: '1:340804760364:web:a88dd172c62029a857b289',
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();
const operationsCollection = collection(db, 'operations');
const operationsQuery = query(operationsCollection, orderBy('createdAt', 'asc'));
let unsubscribeOperations = null;

// ─── Helpers ──────────────────────────────────────────────────────────────────

const mapSnapshotDocs = (docs) =>
  docs.map((snap) => ({ id: snap.id, ...snap.data() }));

async function stopOperationsSubscription() {
  if (unsubscribeOperations) {
    unsubscribeOperations();
    unsubscribeOperations = null;
  }
}

async function subscribeToOperations() {
  await stopOperationsSubscription();

  unsubscribeOperations = onSnapshot(
    operationsQuery,
    (snapshot) => {
      window.handleFirestoreOperationsSnapshot?.(mapSnapshotDocs(snapshot.docs));
    },
    (error) => {
      console.error('Firestore subscription failed:', error);
      const isPermission = error?.code === 'permission-denied' || /permission/i.test(error?.message || '');
      const message = isPermission
        ? 'No tienes permisos para leer o escribir en Firestore. Usa una cuenta @tec.mx autorizada.'
        : 'No fue posible sincronizar las órdenes desde Firestore.';
      window.handleFirestoreSyncError?.(message, error);
    },
  );
}

// ─── Auth actions ─────────────────────────────────────────────────────────────

async function signInWithGoogleFromPopup() {
  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    console.error('Google sign-in failed:', error);
    window.handleFirebaseAuthError?.('No fue posible iniciar sesión con Google.', error);
  }
}

async function signOutCurrentUser() {
  try {
    await signOut(auth);
  } catch (error) {
    console.error('Sign-out failed:', error);
    window.handleFirebaseAuthError?.('No fue posible cerrar la sesión.', error);
  }
}

// ─── Firestore CRUD ───────────────────────────────────────────────────────────

async function createFirestoreOperation(operation) {
  return addDoc(operationsCollection, {
    ...operation,
    createdByEmail: auth.currentUser?.email || '',
    createdByUid: auth.currentUser?.uid || '',
    createdByName: auth.currentUser?.displayName || '',
    createdAt: serverTimestamp(),
  });
}

async function updateFirestoreOperation(id, operation) {
  return updateDoc(doc(db, 'operations', id), {
    ...operation,
    updatedAt: serverTimestamp(),
  });
}

async function clearFirestoreOperationsCollection() {
  const snapshot = await getDocs(operationsCollection);
  for (const snap of snapshot.docs) {
    await deleteDoc(doc(db, 'operations', snap.id));
  }
}

async function replaceOperationsFromJsonImport(operations) {
  await clearFirestoreOperationsCollection();
  for (const op of operations) {
    await createFirestoreOperation(op);
  }
}

// ─── Bridge & Auth state ──────────────────────────────────────────────────────

window.firebaseAuthBridge = {
  signInWithGoogle: signInWithGoogleFromPopup,
  signOutFromDashboard: signOutCurrentUser,
  createOperation: createFirestoreOperation,
  updateOperation: updateFirestoreOperation,
  clearAllOperations: clearFirestoreOperationsCollection,
  replaceOperationsFromJson: replaceOperationsFromJsonImport,
};

window.handleFirebaseModuleReady?.();

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    await stopOperationsSubscription();
    window.handleFirebaseSignedOut?.();
    return;
  }

  window.handleFirebaseSignedIn?.({
    uid: user.uid,
    email: user.email || '',
    displayName: user.displayName || '',
  });

  try {
    await subscribeToOperations();
  } catch (error) {
    console.error('Unable to subscribe to Firestore operations:', error);
    window.handleFirestoreSyncError?.(
      'No fue posible iniciar la sincronización de órdenes con Firestore.',
      error,
    );
  }
});
