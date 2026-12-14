import type { TrendEntry } from '../types/game';

export interface DbManifest {
  version: number;
  updatedAt: string;
  totalEntries: number;
  baseEntries: number;
  expansionEntries: number;
  latestDate: string;
  seasons: number;
}

const IDB_NAME = 'trendlock_live_db';
const IDB_STORE = 'snapshots';
const IDB_KEY = 'latest';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
  });
}

export async function readCachedDatabase(): Promise<{
  manifest: DbManifest;
  trends: TrendEntry[];
} | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_KEY);
      req.onsuccess = () => {
        const val = req.result as
          | { manifest?: DbManifest; trends?: TrendEntry[] }
          | undefined;
        if (val?.manifest && Array.isArray(val.trends) && val.trends.length >= 1000) {
          resolve({ manifest: val.manifest, trends: val.trends });
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function writeCachedDatabase(
  manifest: DbManifest,
  trends: TrendEntry[]
): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put({ manifest, trends }, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore IDB quota/privacy mode errors
  }
}

export async function syncLiveDatabase(
  bundledCount: number
): Promise<{ manifest: DbManifest; trends: TrendEntry[] } | null> {
  try {
    const res = await fetch(`./db/manifest.json?t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const manifest = (await res.json()) as DbManifest;
    if (!manifest || typeof manifest.totalEntries !== 'number') return null;

    const cached = await readCachedDatabase();
    if (
      cached &&
      cached.manifest.updatedAt === manifest.updatedAt &&
      cached.trends.length === manifest.totalEntries
    ) {
      return cached;
    }

    if (manifest.totalEntries <= bundledCount && !cached) {
      return null;
    }

    const dbRes = await fetch(`./db/trends.json?v=${encodeURIComponent(manifest.updatedAt)}`, {
      cache: 'no-store',
    });
    if (!dbRes.ok) return null;
    const data = (await dbRes.json()) as TrendEntry[];
    if (!Array.isArray(data) || data.length < 1000) return null;

    await writeCachedDatabase(manifest, data);
    return { manifest, trends: data };
  } catch {
    return null;
  }
}
