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

export async function kvDelete(key) {
  try {
    const db = await openTabOSDB();
    return await new Promise((resolve) => {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}

export async function replaceUserTodos(items) {
  try {
    const db = await openTabOSDB();
    const raw = JSON.parse(JSON.stringify(items));
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('todos', 'readwrite');
      const store = tx.objectStore('todos');
      const req = store.getAll();
      req.onsuccess = () => {
        for (const existing of req.result || []) {
          if (!existing.contactId) store.delete(existing.id);
        }
        for (const item of raw) {
          if (!item.contactId) store.put(item);
        }
      };
      req.onerror = () => reject(req.error);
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

export async function readBootSnapshot() {
  try {
    const db = await openTabOSDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(['kv', 'notes', 'todos'], 'readonly');
      const kv = tx.objectStore('kv');
      const out = { kv: {}, notes: [], todos: [] };
      for (const key of ['settings_v2', 'pages_v4', 'pages_v3', 'trash', 'countdownEvents', 'mailbox_v1', 'user']) {
        const req = kv.get(key);
        req.onsuccess = () => { out.kv[key] = req.result; };
      }
      const notesReq = tx.objectStore('notes').getAll();
      notesReq.onsuccess = () => { out.notes = notesReq.result || []; };
      const todosReq = tx.objectStore('todos').getAll();
      todosReq.onsuccess = () => { out.todos = todosReq.result || []; };
      tx.oncomplete = () => resolve(out);
      tx.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function getStorageQuotaInfo() {
  // Estimates belong to this origin. Either field can be missing or zero.
  const [estimate, persisted] = await Promise.allSettled([
    Promise.resolve().then(() => navigator.storage?.estimate?.()),
    Promise.resolve().then(() => navigator.storage?.persisted?.())
  ]);
  return { ...estimate.value, persisted: persisted.value };
}
