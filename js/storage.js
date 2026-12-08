/**
 * KROMA X — Auto-Save Settings, C1–C3 Custom Recipe Banks & IndexedDB Photo Vault
 */

import { DEFAULT_CAMERA_STATE, DEFAULT_CUSTOM_SLOTS } from './film-recipes.js';

const SETTINGS_KEY = 'kroma_x_camera_state_v1';
const SLOTS_KEY = 'kroma_x_custom_slots_v1';
const DB_NAME = 'kroma_x_photo_vault';
const DB_VERSION = 1;
const STORE_NAME = 'photos';

function deepMerge(target, source) {
  const out = { ...target };
  if (!source || typeof source !== 'object') return out;
  for (const key of Object.keys(source)) {
    if (
      source[key] &&
      typeof source[key] === 'object' &&
      !Array.isArray(source[key]) &&
      target[key] &&
      typeof target[key] === 'object'
    ) {
      out[key] = deepMerge(target[key], source[key]);
    } else if (source[key] !== undefined) {
      out[key] = source[key];
    }
  }
  return out;
}

export function loadCameraState() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return structuredClone(DEFAULT_CAMERA_STATE);
    const parsed = JSON.parse(raw);
    return deepMerge(DEFAULT_CAMERA_STATE, parsed);
  } catch {
    return structuredClone(DEFAULT_CAMERA_STATE);
  }
}

export function saveCameraState(state) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('KROMA X: Unable to persist camera settings:', err);
  }
}

export function loadCustomSlots() {
  try {
    const raw = localStorage.getItem(SLOTS_KEY);
    if (!raw) return structuredClone(DEFAULT_CUSTOM_SLOTS);
    const parsed = JSON.parse(raw);
    return {
      C1: deepMerge(DEFAULT_CUSTOM_SLOTS.C1, parsed.C1),
      C2: deepMerge(DEFAULT_CUSTOM_SLOTS.C2, parsed.C2),
      C3: deepMerge(DEFAULT_CUSTOM_SLOTS.C3, parsed.C3)
    };
  } catch {
    return structuredClone(DEFAULT_CUSTOM_SLOTS);
  }
}

export function saveCustomSlots(slots) {
  try {
    localStorage.setItem(SLOTS_KEY, JSON.stringify(slots));
  } catch (err) {
    console.warn('KROMA X: Unable to persist custom slots:', err);
  }
}

export function extractSlotPayload(state, customName) {
  return {
    name: customName || '自訂配方',
    filmId: state.filmId,
    wbPreset: state.wbPreset,
    wbKelvin: state.wbKelvin,
    wbShiftR: state.wbShiftR,
    wbShiftB: state.wbShiftB,
    recipe: { ...state.recipe },
    exposureMode: state.exposureMode,
    apertureIndex: state.apertureIndex,
    shutterIndex: state.shutterIndex,
    isoIndex: state.isoIndex,
    evIndex: state.evIndex,
    savedAt: Date.now()
  };
}

/* ==================== IndexedDB Photo Vault ==================== */

let dbPromise = null;

function openVault() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

// In-memory fallback if IndexedDB is blocked in sandboxed iframe preview
let memoryPhotos = [];

export async function savePhotoToVault(photoRecord) {
  try {
    const db = await openVault();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(photoRecord);
      tx.oncomplete = () => resolve(photoRecord);
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    memoryPhotos = [photoRecord, ...memoryPhotos.filter((p) => p.id !== photoRecord.id)].slice(0, 30);
    return photoRecord;
  }
}

export async function listPhotosFromVault() {
  try {
    const db = await openVault();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const items = req.result || [];
        items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [...memoryPhotos];
  }
}

export async function deletePhotoFromVault(photoId) {
  try {
    const db = await openVault();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(photoId);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    memoryPhotos = memoryPhotos.filter((p) => p.id !== photoId);
    return true;
  }
}
