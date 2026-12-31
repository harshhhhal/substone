/**
 * Keeps a second copy of projects in the backend's SQLite database.
 *
 * IndexedDB stays the primary store, so the app behaves as before and keeps working when the backend
 * is off. Saves and deletes are also sent to the backend; `reconcile` catches up both sides at start.
 */
import type { Project } from '../types';

export type StoreName = 'projects' | 'blobs' | 'kv';
export interface Store {
  get: <T>(s: StoreName, k: string) => Promise<T | undefined>;
  all: <T>(s: StoreName) => Promise<T[]>;
  put: (s: StoreName, k: string, v: unknown) => Promise<void>;
  del: (s: StoreName, k: string) => Promise<void>;
}
interface Remote { id: string; updatedAt: number; deletedAt: number | null }

/** Deletions the backend has not heard about yet. */
const PENDING = 'pendingDeletes';

export function withBackendSync(local: Store, base: string | undefined, send: typeof fetch = (...a) => fetch(...a)): Store & { reconcile: () => Promise<void> } {
  if (!base) return { ...local, reconcile: async () => undefined };
  const root = `${base.replace(/\/$/, '')}/api/projects`;
  const request = (path: string, init?: RequestInit, ms = 8000) => send(root + path, { signal: AbortSignal.timeout(ms), ...init });

  // One write at a time per project, always with the newest copy.
  const latest = new Map<string, Project>();
  const writing = new Map<string, Promise<void>>();
  const push = (p: Project) => {
    latest.set(p.id, p);
    if (!writing.has(p.id)) {
      writing.set(p.id, (async () => {
        for (let next = latest.get(p.id); next; next = latest.get(p.id)) {
          latest.delete(p.id);
          try {
            await request(`/${next.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(next) });
          } catch { /* backend off: reconcile() sends it next time */ }
        }
        writing.delete(p.id);
      })());
    }
    return writing.get(p.id)!;
  };

  const pending = async () => (await local.get<string[]>('kv', PENDING)) ?? [];
  const remove = async (id: string) => {
    latest.delete(id);
    await local.put('kv', PENDING, [...new Set([...(await pending()), id])]);
    await writing.get(id);
    try {
      const res = await request(`/${id}`, { method: 'DELETE' });
      if (res.ok) await local.put('kv', PENDING, (await pending()).filter((x) => x !== id));
    } catch { /* retried by reconcile() */ }
  };

  const reconcile = async () => {
    let remote: Remote[];
    try {
      const res = await request('', undefined, 2500);
      if (!res.ok) return;
      remote = await res.json();
    } catch { return; }
    const byId = new Map(remote.map((r) => [r.id, r]));
    const gone = await pending();
    for (const id of gone) await remove(id);
    const mine = await local.all<Project>('projects');
    const have = new Map(mine.map((p) => [p.id, p]));
    for (const p of mine) {
      const r = byId.get(p.id);
      if (r?.deletedAt && p.updatedAt <= r.deletedAt) {
        await local.del('projects', p.id);
        await local.del('blobs', `media:${p.id}`);
      } else if (!r || r.deletedAt || p.updatedAt > r.updatedAt) void push(p);
    }
    for (const r of remote) {
      if (r.deletedAt || gone.includes(r.id) || (have.get(r.id)?.updatedAt ?? -1) >= r.updatedAt) continue;
      try {
        const res = await request(`/${r.id}`);
        if (res.ok) await local.put('projects', r.id, await res.json());
      } catch { /* next time */ }
    }
  };

  return {
    all: local.all,
    /** A project restored from the backend has no media in this browser yet, so fetch it when asked. */
    get: async <T>(s: StoreName, k: string) => {
      const value = await local.get<T>(s, k);
      if (value !== undefined || s !== 'blobs' || !k.startsWith('media:')) return value;
      const id = k.slice('media:'.length);
      if (!(await local.get<Project>('projects', id))?.media) return undefined;
      try {
        const res = await request(`/${id}/media`, undefined, 120_000);
        if (!res.ok) return undefined;
        const blob = await res.blob();
        await local.put('blobs', k, blob);
        return blob as T;
      } catch { return undefined; }
    },
    put: async (s, k, v) => {
      await local.put(s, k, v);
      if (s === 'projects') void push(v as Project);
    },
    del: async (s, k) => {
      await local.del(s, k);
      if (s === 'projects') void remove(k);
    },
    reconcile,
  };
}
