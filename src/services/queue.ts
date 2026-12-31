/** One render at a time, running in the background while you keep editing. */
import type { AnimationPreset, ExportRecord, ExportSettings, Project } from '../types';
import { db } from '../lib/db';
import { useEditor } from '../store/editor';
import { useApp, mediaKey } from '../store/app';
import { backend } from './api';
import { beginTask } from '../store/activity';

const controllers = new Map<string, { controller: AbortController; projectId: string }>();
let chain: Promise<unknown> = Promise.resolve();

/** Update a record whether or not its project is still open. */
async function update(projectId: string, id: string, patch: Partial<ExportRecord>) {
  const apply = (list: ExportRecord[]) => list.map((r) => (r.id === id ? { ...r, ...patch } : r));
  const open = useEditor.getState().project;
  if (open?.id === projectId) return useEditor.getState().patch({ exports: apply(open.exports) });
  const stored = await db.get<Project>('projects', projectId);
  if (stored) await db.put('projects', projectId, { ...stored, exports: apply(stored.exports) });
}

export function enqueue(id: string, project: Project, settings: ExportSettings, animations: AnimationPreset[]) {
  const ctl = new AbortController();
  controllers.set(id, { controller: ctl, projectId: project.id });
  const task = beginTask({ id, kind: 'export', name: project.name, projectId: project.id,
    stage: 'Queued', queued: true, cancel: () => cancel(id) });
  ctl.signal.addEventListener('abort', () => task.fail(ctl.signal.reason), { once: true });
  chain = chain.then(async () => {
    if (ctl.signal.aborted) return;
    try {
      task.progress({ stage: 'Opening media', percent: 0 });
      const file = (await db.get<Blob>('blobs', mediaKey(project.id))) ?? null;
      ctl.signal.throwIfAborted();
      let last = 0;
      const result = await backend.render(project, settings, file, (p) => {
        task.progress(p);
        if (p.percent - last >= 4 && p.percent < 100) { last = p.percent; void update(project.id, id, { status: 'rendering', progress: p.percent }); }
      }, ctl.signal, animations);
      await update(project.id, id, { status: result.status, url: result.url, progress: 100 });
      task.done(result.url);
    } catch (e) {
      task.fail(e);
      const aborted = (e as Error).name === 'AbortError';
      await update(project.id, id, { status: aborted ? 'cancelled' : 'failed', error: aborted ? undefined : (e as Error).message });
      if (!aborted) useApp.getState().notify((e as Error).message);
    } finally {
      controllers.delete(id);
    }
  });
}

export function cancel(id: string) {
  const entry = controllers.get(id);
  if (!entry) return;
  entry.controller.abort();
  controllers.delete(id);
  void update(entry.projectId, id, { status: 'cancelled' });
}

/** Lets the editor mark records left over from before a reload as cancelled. */
export const isRunning = (id: string) => controllers.has(id);
