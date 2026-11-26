import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deleteWorldById,
  importWorldFromJson,
  listSaveSlots,
  loadActiveWorldId,
  loadWorldById,
  loadWorldOrCreateDefault,
  LS_META_PREFIX,
  LS_WORLD_PREFIX,
  saveWorld,
} from './db';
import { createDefaultUniverse } from '../simulation/universe';
import { UniverseWorld } from '../types/chess';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  quotaLimitBytes: number | null = null;

  get length(): number {
    return this.map.size;
  }

  clear(): void {
    this.map.clear();
  }

  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }

  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.map.delete(key);
  }

  setItem(key: string, value: string): void {
    if (this.quotaLimitBytes !== null && value.length > this.quotaLimitBytes) {
      throw new Error('QuotaExceededError: Storage limit reached');
    }
    this.map.set(key, value);
  }
}

function createFakeIndexedDb(storesSeed?: {
  worlds?: Record<string, unknown>;
  meta?: Record<string, unknown>;
  failOpen?: boolean;
  failPut?: boolean;
}) {
  const worlds = new Map<string, unknown>(Object.entries(storesSeed?.worlds ?? {}));
  const meta = new Map<string, unknown>(Object.entries(storesSeed?.meta ?? {}));

  const idb: Partial<IDBFactory> = {
    open: (() => {
      const req: Record<string, unknown> = {};
      queueMicrotask(() => {
        if (storesSeed?.failOpen) {
          req.error = new Error('IndexedDB blocked');
          if (typeof req.onerror === 'function') (req.onerror as () => void)();
          return;
        }
        const storeFor = (name: string) => {
          const backing = name === 'worlds' ? worlds : meta;
          const keyProp = name === 'worlds' ? 'id' : 'key';
          return {
            get: (key: IDBValidKey) => {
              const r: Record<string, unknown> = { result: backing.get(String(key)) };
              queueMicrotask(() => {
                if (typeof r.onsuccess === 'function') (r.onsuccess as () => void)();
              });
              return r;
            },
            getAll: () => {
              const r: Record<string, unknown> = { result: Array.from(backing.values()) };
              queueMicrotask(() => {
                if (typeof r.onsuccess === 'function') (r.onsuccess as () => void)();
              });
              return r;
            },
            put: (value: Record<string, unknown>) => {
              const r: Record<string, unknown> = {};
              queueMicrotask(() => {
                if (storesSeed?.failPut) {
                  r.error = new Error('IDB QuotaExceeded');
                  if (typeof r.onerror === 'function') (r.onerror as () => void)();
                  return;
                }
                backing.set(String(value[keyProp]), structuredClone(value));
                if (typeof r.onsuccess === 'function') (r.onsuccess as () => void)();
              });
              return r;
            },
            delete: (key: IDBValidKey) => {
              const r: Record<string, unknown> = {};
              queueMicrotask(() => {
                backing.delete(String(key));
                if (typeof r.onsuccess === 'function') (r.onsuccess as () => void)();
              });
              return r;
            },
          };
        };

        const db = {
          objectStoreNames: { contains: () => true },
          createObjectStore: () => ({}),
          close: () => undefined,
          transaction: (storeName: string) => ({
            objectStore: () => storeFor(storeName),
          }),
        };
        req.result = db;
        if (typeof req.onsuccess === 'function') (req.onsuccess as () => void)();
      });
      return req as unknown as IDBOpenDBRequest;
    }) as IDBFactory['open'],
  };

  return { idb: idb as IDBFactory, worlds, meta };
}

test('db persistence writes to IndexedDB, falls back to localStorage, and reports total failure honestly', async () => {
  const ls = new MemoryStorage();
  const fake = createFakeIndexedDb();
  const origIdb = (globalThis as { indexedDB?: unknown }).indexedDB;
  const origLs = (globalThis as { localStorage?: unknown }).localStorage;

  try {
    (globalThis as { indexedDB?: unknown }).indexedDB = fake.idb;
    (globalThis as { localStorage?: unknown }).localStorage = ls;

    const w = createDefaultUniverse('Primary Save Test', 101);
    const idbRes = await saveWorld(w);
    assert.equal(idbRes.ok, true);
    assert.equal(idbRes.backend, 'indexeddb');
    assert.ok(fake.worlds.has(w.id));
    assert.ok(fake.meta.has(`backup_${w.id}`));

    // Now break IndexedDB and verify clean localStorage fallback
    const brokenIdb = createFakeIndexedDb({ failOpen: true });
    (globalThis as { indexedDB?: unknown }).indexedDB = brokenIdb.idb;
    const wFallback: UniverseWorld = { ...w, season: 2, updatedAt: w.updatedAt + 5000 };
    const lsRes = await saveWorld(wFallback);
    assert.equal(lsRes.ok, true);
    assert.equal(lsRes.backend, 'localstorage');
    assert.ok(ls.getItem(`${LS_WORLD_PREFIX}${w.id}`));

    // Break both IndexedDB and localStorage (quota limit) -> ok: false, backend: 'none'
    ls.quotaLimitBytes = 10;
    const failRes = await saveWorld(wFallback);
    assert.equal(failRes.ok, false);
    assert.equal(failRes.backend, 'none');
    assert.ok((failRes.error ?? '').length > 0);
  } finally {
    (globalThis as { indexedDB?: unknown }).indexedDB = origIdb;
    (globalThis as { localStorage?: unknown }).localStorage = origLs;
  }
});

test('db recovers from corrupted primary save via backup and reconciles newer fallback saves into IndexedDB', async () => {
  const ls = new MemoryStorage();
  const w = createDefaultUniverse('Recovery World', 202);
  const olderCopy: UniverseWorld = { ...w, season: 1, updatedAt: 1000 };
  const newerFallbackCopy: UniverseWorld = { ...w, season: 4, updatedAt: 9000 };

  const fake = createFakeIndexedDb({
    worlds: {
      // Corrupt primary entry missing players array
      [w.id]: { id: w.id, name: w.name, season: 99 },
    },
    meta: {
      [`backup_${w.id}`]: { key: `backup_${w.id}`, value: olderCopy },
      activeWorldId: { key: 'activeWorldId', value: w.id, updatedAt: 1000 },
    },
  });

  const origIdb = (globalThis as { indexedDB?: unknown }).indexedDB;
  const origLs = (globalThis as { localStorage?: unknown }).localStorage;

  try {
    (globalThis as { indexedDB?: unknown }).indexedDB = fake.idb;
    (globalThis as { localStorage?: unknown }).localStorage = ls;

    // 1. Corrupt primary falls back cleanly to backup
    const recoveredOnly = await loadWorldById(w.id);
    assert.ok(recoveredOnly);
    assert.equal(recoveredOnly.season, 1);

    // 2. When localStorage has a newer fallback save created while IDB was down, reconciliation promotes it to IDB
    ls.setItem(`${LS_WORLD_PREFIX}${w.id}`, JSON.stringify(newerFallbackCopy));
    ls.setItem(
      `${LS_META_PREFIX}activeWorldId`,
      JSON.stringify({ key: 'activeWorldId', value: w.id, updatedAt: 9000 })
    );

    const loaded = await loadWorldOrCreateDefault();
    assert.equal(loaded.id, w.id);
    assert.equal(loaded.season, 4);
    assert.equal((fake.worlds.get(w.id) as UniverseWorld).season, 4);
    assert.equal(ls.getItem(`${LS_WORLD_PREFIX}${w.id}`), null);

    // 3. Delete cleans both stores and activeWorldId
    const second = createDefaultUniverse('Second World', 303);
    await saveWorld(second);
    const slotsBefore = await listSaveSlots();
    assert.equal(slotsBefore.length, 2);

    await deleteWorldById(second.id);
    const slotsAfter = await listSaveSlots();
    assert.equal(slotsAfter.length, 1);
    assert.equal(await loadActiveWorldId(), w.id);
  } finally {
    (globalThis as { indexedDB?: unknown }).indexedDB = origIdb;
    (globalThis as { localStorage?: unknown }).localStorage = origLs;
  }
});

test('importWorldFromJson rejects malformed JSON or missing core schema arrays', () => {
  const badJson = importWorldFromJson('{not json');
  assert.equal(badJson.valid, false);

  const missingArrays = importWorldFromJson(JSON.stringify({ id: 'w1', name: 'Broken' }));
  assert.equal(missingArrays.valid, false);
});
