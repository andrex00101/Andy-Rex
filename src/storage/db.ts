import { UniverseWorld, UserSettings } from '../types/chess';
import { createDefaultUniverse, DEFAULT_SETTINGS } from '../simulation/universe';

const DB_NAME = 'gm_circuit_offline_db';
const DB_VERSION = 1;
const STORE_WORLDS = 'worlds';
const STORE_META = 'meta';

export const LS_WORLD_PREFIX = 'gmc_world_';
export const LS_META_PREFIX = 'gmc_meta_';

export interface SaveSlotSummary {
  id: string;
  name: string;
  season: number;
  playersCount: number;
  gamesCount: number;
  tournamentsCount: number;
  updatedAt: number;
  storageBackend?: 'indexeddb' | 'localstorage';
}

export interface SaveResult {
  ok: boolean;
  backend: 'indexeddb' | 'localstorage' | 'none';
  error?: string;
}

function getStorage(kind: 'indexeddb' | 'localstorage'): IDBFactory | Storage | undefined {
  if (kind === 'indexeddb') {
    return typeof globalThis !== 'undefined' && 'indexedDB' in globalThis
      ? (globalThis as { indexedDB?: IDBFactory }).indexedDB
      : undefined;
  }
  try {
    return typeof globalThis !== 'undefined' && 'localStorage' in globalThis
      ? (globalThis as { localStorage?: Storage }).localStorage
      : undefined;
  } catch {
    return undefined;
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const idb = getStorage('indexeddb') as IDBFactory | undefined;
    if (!idb) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    try {
      const req = idb.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_WORLDS)) {
          db.createObjectStore(STORE_WORLDS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
    } catch (err) {
      reject(err instanceof Error ? err : new Error('Failed to open IndexedDB'));
    }
  });
}

async function idbGet<T>(storeName: string, key: IDBValidKey): Promise<T | null> {
  let db: IDBDatabase | null = null;
  try {
    db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db!.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  } finally {
    db?.close();
  }
}

async function idbPutRaw(storeName: string, value: unknown): Promise<{ ok: boolean; error?: string }> {
  let db: IDBDatabase | null = null;
  try {
    db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.put(value);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error('IndexedDB write failed'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'IndexedDB write failed' };
  } finally {
    db?.close();
  }
}

function lsPutRaw(key: string, value: unknown): { ok: boolean; error?: string } {
  const ls = getStorage('localstorage') as Storage | undefined;
  if (!ls) return { ok: false, error: 'localStorage unavailable' };
  try {
    ls.setItem(key, JSON.stringify(value));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'localStorage quota exceeded or unavailable',
    };
  }
}

function lsGetRaw<T>(key: string): T | null {
  const ls = getStorage('localstorage') as Storage | undefined;
  if (!ls) return null;
  try {
    const raw = ls.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function lsDeleteRaw(key: string): void {
  const ls = getStorage('localstorage') as Storage | undefined;
  if (!ls) return;
  try {
    ls.removeItem(key);
  } catch {
    // ignore
  }
}

function lsGetAllWorlds(): UniverseWorld[] {
  const ls = getStorage('localstorage') as Storage | undefined;
  if (!ls) return [];
  const results: UniverseWorld[] = [];
  try {
    for (let i = 0; i < ls.length; i++) {
      const key = ls.key(i);
      if (!key || !key.startsWith(LS_WORLD_PREFIX)) continue;
      const raw = ls.getItem(key);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw);
        const check = validateWorldData(parsed);
        if (check.valid && check.world) {
          results.push(check.world);
        }
      } catch {
        // Skip corrupt localStorage world entry
      }
    }
  } catch {
    // ignore storage iteration errors
  }
  return results;
}

async function dualPut(
  storeName: string,
  lsKey: string,
  value: unknown,
  mirrorToLs = false
): Promise<SaveResult> {
  const idbRes = await idbPutRaw(storeName, value);
  if (idbRes.ok) {
    if (mirrorToLs) {
      lsPutRaw(lsKey, value);
    }
    return { ok: true, backend: 'indexeddb' };
  }

  const lsRes = lsPutRaw(lsKey, value);
  if (lsRes.ok) {
    return { ok: true, backend: 'localstorage' };
  }

  return {
    ok: false,
    backend: 'none',
    error: `Storage unavailable: IndexedDB (${idbRes.error ?? 'failed'}) & localStorage (${lsRes.error ?? 'failed'})`,
  };
}

async function idbGetAll<T>(storeName: string): Promise<{ ok: boolean; items: T[] }> {
  let db: IDBDatabase | null = null;
  try {
    db = await openDb();
    const items = await new Promise<T[]>((resolve, reject) => {
      const tx = db!.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    return { ok: true, items };
  } catch {
    return { ok: false, items: [] };
  } finally {
    db?.close();
  }
}

async function idbDelete(storeName: string, key: IDBValidKey): Promise<void> {
  let db: IDBDatabase | null = null;
  try {
    db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // ignore
  } finally {
    db?.close();
  }
}

export function validateWorldData(raw: unknown): { valid: boolean; error?: string; world?: UniverseWorld } {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Save file is not a valid JSON object.' };
  }
  const obj = raw as Partial<UniverseWorld>;
  if (!obj.id || typeof obj.id !== 'string') {
    return { valid: false, error: 'Missing valid world ID.' };
  }
  if (!obj.name || typeof obj.name !== 'string') {
    return { valid: false, error: 'Missing valid world name.' };
  }
  if (!Array.isArray(obj.players) || !Array.isArray(obj.teams) || !Array.isArray(obj.tournaments) || !Array.isArray(obj.games)) {
    return { valid: false, error: 'Save file is missing core arrays (players, teams, tournaments, or games).' };
  }

  // Forward-compatible migration safeguard (also preserves stored updatedAt so reconciliation picks latest accurately)
  const migrated: UniverseWorld = {
    id: obj.id,
    name: obj.name,
    seed: typeof obj.seed === 'number' ? obj.seed : 202611,
    season: typeof obj.season === 'number' ? obj.season : 1,
    calendarMonth: typeof obj.calendarMonth === 'number' ? obj.calendarMonth : 1,
    players: obj.players,
    teams: obj.teams,
    tournaments: obj.tournaments,
    games: obj.games,
    press: Array.isArray(obj.press) ? obj.press : [],
    awards: Array.isArray(obj.awards) ? obj.awards : [],
    challenges: Array.isArray(obj.challenges) ? obj.challenges : [],
    hallOfFameIds: Array.isArray(obj.hallOfFameIds) ? obj.hallOfFameIds : [],
    activeLiveMatches: Array.isArray(obj.activeLiveMatches) ? obj.activeLiveMatches : [],
    completedObjectives: Array.isArray(obj.completedObjectives) ? obj.completedObjectives : [],
    dismissedObjectives: Boolean(obj.dismissedObjectives),
    createdAt: typeof obj.createdAt === 'number' ? obj.createdAt : Date.now(),
    updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : Date.now(),
    schemaVersion: typeof obj.schemaVersion === 'number' ? obj.schemaVersion : 1,
  };

  return { valid: true, world: migrated };
}

export async function loadSettings(): Promise<UserSettings> {
  const row = await idbGet<{ key: string; value: UserSettings }>(STORE_META, 'settings');
  const lsRow = lsGetRaw<{ value?: UserSettings; updatedAt?: number }>(`${LS_META_PREFIX}settings`);
  if (row?.value) {
    return { ...DEFAULT_SETTINGS, ...row.value };
  }
  if (lsRow?.value) {
    const merged = { ...DEFAULT_SETTINGS, ...lsRow.value };
    // Best-effort sync fallback settings to IndexedDB
    void idbPutRaw(STORE_META, { key: 'settings', value: merged });
    return merged;
  }
  return DEFAULT_SETTINGS;
}

export async function saveSettings(settings: UserSettings): Promise<SaveResult> {
  return dualPut(STORE_META, `${LS_META_PREFIX}settings`, { key: 'settings', value: settings }, true);
}

export async function loadActiveWorldId(): Promise<string | null> {
  const row = await idbGet<{ key: string; value: string; updatedAt?: number }>(STORE_META, 'activeWorldId');
  const lsRow = lsGetRaw<{ value?: string; updatedAt?: number }>(`${LS_META_PREFIX}activeWorldId`);
  if (lsRow?.value && (!row?.value || (lsRow.updatedAt ?? 0) > (row.updatedAt ?? 0))) {
    return lsRow.value;
  }
  return row?.value ?? lsRow?.value ?? null;
}

export async function saveActiveWorldId(worldId: string): Promise<SaveResult> {
  return dualPut(
    STORE_META,
    `${LS_META_PREFIX}activeWorldId`,
    { key: 'activeWorldId', value: worldId, updatedAt: Date.now() },
    true
  );
}

export async function saveWorld(world: UniverseWorld): Promise<SaveResult> {
  const stamped: UniverseWorld = { ...world, updatedAt: Date.now() };
  const primaryRes = await dualPut(STORE_WORLDS, `${LS_WORLD_PREFIX}${stamped.id}`, stamped, false);

  if (primaryRes.ok) {
    if (primaryRes.backend === 'indexeddb') {
      // Remove stale fallback copy only if we successfully wrote newer state to IndexedDB,
      // avoiding quota bloat while keeping backup inside IndexedDB meta store.
      await idbPutRaw(STORE_META, { key: `backup_${stamped.id}`, value: stamped });
    } else {
      lsPutRaw(`${LS_META_PREFIX}backup_${stamped.id}`, { key: `backup_${stamped.id}`, value: stamped });
    }
    await saveActiveWorldId(stamped.id);
  }

  return primaryRes;
}

async function readBestWorldCopy(id: string): Promise<{ world: UniverseWorld; fromFallback: boolean } | null> {
  const [idbMain, idbBackup] = await Promise.all([
    idbGet<UniverseWorld>(STORE_WORLDS, id),
    idbGet<{ key: string; value: UniverseWorld }>(STORE_META, `backup_${id}`),
  ]);
  const lsMain = lsGetRaw<UniverseWorld>(`${LS_WORLD_PREFIX}${id}`);
  const lsBackup = lsGetRaw<{ key: string; value: UniverseWorld }>(`${LS_META_PREFIX}backup_${id}`)?.value ?? null;

  const candidates: Array<{ world: UniverseWorld; fromFallback: boolean }> = [];
  for (const [raw, fromFallback] of [
    [idbMain, false],
    [idbBackup?.value, false],
    [lsMain, true],
    [lsBackup, true],
  ] as const) {
    const check = validateWorldData(raw);
    if (check.valid && check.world) {
      candidates.push({ world: check.world, fromFallback });
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.world.updatedAt - a.world.updatedAt);
  return candidates[0];
}

// Reconcile any valid localStorage fallback worlds into IndexedDB once IndexedDB becomes available,
// preserving whichever copy has the newer updatedAt timestamp.
async function reconcileDualStores(): Promise<Array<{ world: UniverseWorld; backend: 'indexeddb' | 'localstorage' }>> {
  const idbResult = await idbGetAll<UniverseWorld>(STORE_WORLDS);
  const lsWorlds = lsGetAllWorlds();

  const merged = new Map<string, { world: UniverseWorld; backend: 'indexeddb' | 'localstorage'; needsIdbSync: boolean }>();

  for (const raw of idbResult.items) {
    const check = validateWorldData(raw);
    if (check.valid && check.world) {
      merged.set(check.world.id, { world: check.world, backend: 'indexeddb', needsIdbSync: false });
    }
  }

  for (const lsw of lsWorlds) {
    const existing = merged.get(lsw.id);
    if (!existing || lsw.updatedAt > existing.world.updatedAt) {
      merged.set(lsw.id, {
        world: lsw,
        backend: idbResult.ok ? 'indexeddb' : 'localstorage',
        needsIdbSync: idbResult.ok,
      });
    }
  }

  if (idbResult.ok) {
    for (const entry of merged.values()) {
      if (entry.needsIdbSync) {
        const synced = await idbPutRaw(STORE_WORLDS, entry.world);
        if (synced.ok) {
          await idbPutRaw(STORE_META, { key: `backup_${entry.world.id}`, value: entry.world });
          lsDeleteRaw(`${LS_WORLD_PREFIX}${entry.world.id}`);
          lsDeleteRaw(`${LS_META_PREFIX}backup_${entry.world.id}`);
        }
      }
    }
  }

  return Array.from(merged.values()).map(({ world, backend }) => ({ world, backend }));
}

export async function loadWorldOrCreateDefault(): Promise<UniverseWorld> {
  // Ensure any fallback saves created while IndexedDB was offline are reconciled cleanly first
  const reconciled = await reconcileDualStores();

  const activeId = await loadActiveWorldId();
  if (activeId) {
    const best = await readBestWorldCopy(activeId);
    if (best) {
      if (best.fromFallback) {
        // Attempt upgrading fallback world into IndexedDB without altering its updatedAt
        const synced = await idbPutRaw(STORE_WORLDS, best.world);
        if (synced.ok) {
          await idbPutRaw(STORE_META, { key: `backup_${best.world.id}`, value: best.world });
          lsDeleteRaw(`${LS_WORLD_PREFIX}${best.world.id}`);
        }
      }
      return best.world;
    }
  }

  if (reconciled.length > 0) {
    reconciled.sort((a, b) => b.world.updatedAt - a.world.updatedAt);
    const chosen = reconciled[0].world;
    await saveActiveWorldId(chosen.id);
    return chosen;
  }

  const fresh = createDefaultUniverse();
  await saveWorld(fresh);
  return fresh;
}

export async function listSaveSlots(): Promise<SaveSlotSummary[]> {
  const entries = await reconcileDualStores();
  return entries
    .map(({ world: w, backend }) => ({
      id: w.id,
      name: w.name,
      season: w.season,
      playersCount: w.players.length,
      gamesCount: w.games.length,
      tournamentsCount: w.tournaments.length,
      updatedAt: w.updatedAt,
      storageBackend: backend,
    }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function loadWorldById(id: string): Promise<UniverseWorld | null> {
  const best = await readBestWorldCopy(id);
  if (!best) return null;
  await saveActiveWorldId(best.world.id);
  return best.world;
}

export async function deleteWorldById(id: string): Promise<void> {
  await Promise.all([
    idbDelete(STORE_WORLDS, id),
    idbDelete(STORE_META, `backup_${id}`),
  ]);
  lsDeleteRaw(`${LS_WORLD_PREFIX}${id}`);
  lsDeleteRaw(`${LS_META_PREFIX}backup_${id}`);

  const activeId = await loadActiveWorldId();
  if (activeId === id) {
    const remaining = await listSaveSlots();
    if (remaining[0]) {
      await saveActiveWorldId(remaining[0].id);
    } else {
      lsDeleteRaw(`${LS_META_PREFIX}activeWorldId`);
      await idbDelete(STORE_META, 'activeWorldId');
    }
  }
}

export function exportWorldToJson(world: UniverseWorld): string {
  return JSON.stringify(world, null, 2);
}

export function importWorldFromJson(jsonText: string): {
  valid: boolean;
  error?: string;
  world?: UniverseWorld;
} {
  try {
    const parsed = JSON.parse(jsonText);
    return validateWorldData(parsed);
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : 'Invalid JSON file.',
    };
  }
}
