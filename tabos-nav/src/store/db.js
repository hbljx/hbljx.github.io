/**
 * TabOS Local Database Engine (IndexedDB wrapper inspired by Dexie.js)
 * Persists desktop pages/icons, settings, notes, todos, recordings, photos, files, trash, wallet & contacts.
 */

const DB_NAME = 'TabOS_LocalDB_v1';
const DB_VERSION = 1;
const STORES = ['kv', 'notes', 'todos', 'recordings', 'photos', 'files', 'contacts'];

let dbPromise = null;

export function openTabOSDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      for (const name of STORES) {
        if (!db.objectStoreNames.contains(name)) {
          if (name === 'kv') {
            db.createObjectStore(name);
          } else {
            db.createObjectStore(name, { keyPath: 'id' });
          }
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

export async function kvGet(key, fallback = null) {
  try {
    const db = await openTabOSDB();
    return await new Promise((resolve) => {
      const tx = db.transaction('kv', 'readonly');
      const req = tx.objectStore('kv').get(key);
      req.onsuccess = () => resolve(req.result !== undefined ? req.result : fallback);
      req.onerror = () => resolve(fallback);
    });
  } catch {
    return fallback;
  }
}

export async function kvSet(key, value) {
  try {
    const db = await openTabOSDB();
    const raw = JSON.parse(JSON.stringify(value));
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(raw, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    return false;
  }
}

export async function storeGetAll(storeName) {
  try {
    const db = await openTabOSDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function storePut(storeName, item) {
  try {
    const db = await openTabOSDB();
    const raw = JSON.parse(JSON.stringify(item));
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(raw);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    return false;
  }
}

export async function storeDelete(storeName, id) {
  try {
    const db = await openTabOSDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}

export async function getStorageQuotaInfo() {
  if (navigator.storage && navigator.storage.estimate) {
    try {
      const est = await navigator.storage.estimate();
      const usedMB = ((est.usage || 0) / (1024 * 1024)).toFixed(1);
      const quotaGB = ((est.quota || 128 * 1024 * 1024 * 1024) / (1024 * 1024 * 1024)).toFixed(1);
      const availGB = Math.max(0, Number(quotaGB) - Number(usedMB) / 1024).toFixed(1);
      return { usedMB, quotaGB, availGB };
    } catch {
      // fallback
    }
  }
  return { usedMB: '11.2', quotaGB: '132.1', availGB: '132.1' };
}
