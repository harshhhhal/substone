import { describe, expect, it } from 'vitest';
import { withBackendSync, type Store } from '../src/lib/sync';
import type { Project } from '../src/types';

const memory = () => {
  const data = new Map<string, unknown>();
  const store: Store = {
    get: async <T>(s: string, k: string) => data.get(`${s}/${k}`) as T | undefined,
    all: async <T>(s: string) => [...data].filter(([k]) => k.startsWith(`${s}/`)).map(([, v]) => v as T),
    put: async (s, k, v) => void data.set(`${s}/${k}`, v),
    del: async (s, k) => void data.delete(`${s}/${k}`),
  };
  return store;
};

/** A stand-in for the projects API, with the same rules as the real one. */
const server = () => {
  const rows = new Map<string, { project: Project | null; updatedAt: number; deletedAt: number | null }>();
  const state = { down: false, rows };
  const send = (async (url: string, init?: RequestInit) => {
    if (state.down) throw new TypeError('offline');
    const [, id, media] = /\/api\/projects\/?([^/]*)(\/media)?$/.exec(url)!;
    const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
    if (media) return new Response('video bytes');
    if (!id) return reply([...rows].map(([k, r]) => ({ id: k, updatedAt: r.updatedAt, deletedAt: r.deletedAt })));
    if (init?.method === 'PUT') {
      const p = JSON.parse(init.body as string) as Project;
      rows.set(id, { project: p, updatedAt: p.updatedAt, deletedAt: null });
      return reply({ saved: true });
    }
    if (init?.method === 'DELETE') { rows.set(id, { project: null, updatedAt: 0, deletedAt: Date.now() }); return reply({}); }
    return rows.get(id)?.project ? reply(rows.get(id)!.project) : reply({}, 404);
  }) as typeof fetch;
  return { state, send };
};

const project = (id: string, updatedAt: number, name = id) => ({ id, updatedAt, name, media: { name: 'a.mp4' } }) as unknown as Project;
const settle = () => new Promise((r) => setTimeout(r, 20));

describe('project sync', () => {
  it('copies saves to the backend and catches up after it was off', async () => {
    const { state, send } = server();
    const db = withBackendSync(memory(), 'http://x', send);
    state.down = true;
    await db.put('projects', 'p1', project('p1', 5));
    await settle();
    expect(state.rows.size).toBe(0);
    state.down = false;
    await db.reconcile();
    await settle();
    expect(state.rows.get('p1')?.updatedAt).toBe(5);
  });

  it('restores projects and media into an empty browser', async () => {
    const { state, send } = server();
    state.rows.set('p1', { project: project('p1', 5), updatedAt: 5, deletedAt: null });
    const db = withBackendSync(memory(), 'http://x', send);
    await db.reconcile();
    expect((await db.all<Project>('projects')).map((p) => p.id)).toEqual(['p1']);
    expect(await (await db.get<Blob>('blobs', 'media:p1'))!.text()).toBe('video bytes');
  });

  it('keeps the newer copy', async () => {
    const { state, send } = server();
    state.rows.set('p1', { project: project('p1', 9, 'newer on backend'), updatedAt: 9, deletedAt: null });
    const local = memory();
    await local.put('projects', 'p1', project('p1', 3, 'old'));
    await withBackendSync(local, 'http://x', send).reconcile();
    expect((await local.get<Project>('projects', 'p1'))!.name).toBe('newer on backend');
  });

  it('remembers a deletion made while the backend was off', async () => {
    const { state, send } = server();
    state.rows.set('p1', { project: project('p1', 5), updatedAt: 5, deletedAt: null });
    const db = withBackendSync(memory(), 'http://x', send);
    await db.reconcile();
    state.down = true;
    await db.del('projects', 'p1');
    await settle();
    state.down = false;
    await db.reconcile();
    expect(state.rows.get('p1')?.deletedAt).toBeTruthy();
    expect(await db.all('projects')).toEqual([]);
  });

  it('does nothing extra without a backend', async () => {
    const local = memory();
    const db = withBackendSync(local, undefined, (() => { throw new Error('no requests expected'); }) as typeof fetch);
    await db.put('projects', 'p1', project('p1', 1));
    await db.reconcile();
    expect(await local.all('projects')).toHaveLength(1);
  });
});
