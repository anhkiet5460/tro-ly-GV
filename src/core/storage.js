// ============================================================================
// SHARED PERSISTENT BROWSER STORAGE (IndexedDB + localStorage Fallback)
// Stores: problems, sessions, lessonPlans
// ============================================================================

const DB_NAME = 'tlgv_workspace_db_v1';
const DB_VERSION = 2;

export const STORES = {
  PROBLEMS: 'problems',
  SESSIONS: 'sessions',
  LESSON_PLANS: 'lessonPlans',
  OLM_SETS: 'olmSets'
};

let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!window.indexedDB) return reject(new Error('No IndexedDB'));
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      Object.values(STORES).forEach((storeName) => {
        if (!db.objectStoreNames.contains(storeName)) {
          db.createObjectStore(storeName, { keyPath: 'id' });
        }
      });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function idbGetAll(store) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const req = db.transaction(store, 'readonly').objectStore(store).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      return JSON.parse(localStorage.getItem(`tlgv_fb_${store}`) || '[]');
    } catch {
      return [];
    }
  }
}

async function idbPut(store, item) {
  const now = new Date().toISOString();
  const payload = { ...item, createdAt: item.createdAt || now, updatedAt: now };
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const req = db.transaction(store, 'readwrite').objectStore(store).put(payload);
      req.onsuccess = () => resolve(payload);
      req.onerror = () => reject(req.error);
    });
  } catch {
    const list = await idbGetAll(store);
    const idx = list.findIndex((x) => x.id === payload.id);
    if (idx >= 0) list[idx] = payload;
    else list.unshift(payload);
    try {
      localStorage.setItem(`tlgv_fb_${store}`, JSON.stringify(list));
    } catch {
      const slim = list.map((x) => (x?.problemMedia ? { ...x, problemMedia: [] } : x));
      try { localStorage.setItem(`tlgv_fb_${store}`, JSON.stringify(slim)); } catch (_) {}
    }
    return payload;
  }
}

async function idbDelete(store, id) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const req = db.transaction(store, 'readwrite').objectStore(store).delete(id);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  } catch {
    const list = (await idbGetAll(store)).filter((x) => x.id !== id);
    localStorage.setItem(`tlgv_fb_${store}`, JSON.stringify(list));
    return true;
  }
}

async function idbClear(store) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const req = db.transaction(store, 'readwrite').objectStore(store).clear();
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  } catch {
    localStorage.removeItem(`tlgv_fb_${store}`);
    return true;
  }
}

function sortByRecent(list) {
  return list.sort(
    (a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0)
  );
}

// Problems
export async function getAllProblems() {
  return sortByRecent(await idbGetAll(STORES.PROBLEMS));
}
export async function saveProblem(p) {
  return idbPut(STORES.PROBLEMS, p);
}
export async function deleteProblem(id) {
  return idbDelete(STORES.PROBLEMS, id);
}

// Grading Sessions
export async function getAllSessions() {
  return sortByRecent(await idbGetAll(STORES.SESSIONS));
}
export async function saveSession(s) {
  return idbPut(STORES.SESSIONS, s);
}
export async function deleteSession(id) {
  return idbDelete(STORES.SESSIONS, id);
}

// Lesson Plans (5512)
export async function getAllLessonPlans() {
  return sortByRecent(await idbGetAll(STORES.LESSON_PLANS));
}
export async function saveLessonPlan(lp) {
  return idbPut(STORES.LESSON_PLANS, lp);
}
export async function deleteLessonPlan(id) {
  return idbDelete(STORES.LESSON_PLANS, id);
}

// OLM Question Sets
export async function getAllOlmSets() {
  return sortByRecent(await idbGetAll(STORES.OLM_SETS));
}
export async function saveOlmSet(setObj) {
  return idbPut(STORES.OLM_SETS, setObj);
}
export async function deleteOlmSet(id) {
  return idbDelete(STORES.OLM_SETS, id);
}

// Clear all stores
export async function clearAllStorage() {
  await Promise.all(Object.values(STORES).map((s) => idbClear(s)));
}
