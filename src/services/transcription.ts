import { backend } from './api';
import { db } from '../lib/db';
import { uid } from '../lib/util';
import { active, beginTask, combineTasks, useActivity } from '../store/activity';
import { useEditor } from '../store/editor';
import { useApp } from '../store/app';
import type { Project } from '../types';

// Keep polling when Setup unmounts. Only the initiating project can receive
// the transcript, and newer manual changes take precedence.
export async function transcribe(project: Project, file: Blob | null) {
  const { id, name } = project;
  const { tasks, remote } = useActivity.getState();
  if (combineTasks(tasks, remote).some(t => active(t) && t.projectId === id && t.kind === 'transcription')) return;
  const controller = new AbortController();
  const task = beginTask({ id: uid('speech'), kind: 'transcription', projectId: id, name,
    stage: 'Starting transcription', cancel: () => controller.abort() });
  const notify = useApp.getState().notify;
  try {
    const result = await backend.transcribe(project, file, task.progress, controller.signal);
    controller.signal.throwIfAborted();
    const stored = await db.get<Project>('projects', id);
    controller.signal.throwIfAborted();
    const editor = useEditor.getState();
    const open = editor.project?.id === id;
    const current = open ? editor.project : stored;
    if (!current) throw new Error('The project was removed during transcription.');
    if (JSON.stringify(current.captions) !== JSON.stringify(project.captions) ||
        JSON.stringify(current.media) !== JSON.stringify(project.media)) {
      throw new Error('The captions or media changed during transcription. Your edits were kept. Transcribe again to replace them.');
    }
    if (open) {
      editor.edit(() => ({ captions: result.captions }));
      editor.patch({ detectedLanguage: result.language, transcriptSource: result.source });
      await editor.save();
      const saved = useEditor.getState();
      if (saved.project?.id === id && saved.saveState === 'error') {
        throw new Error('Transcription finished but saving failed. Please save again in the editor.');
      }
    } else {
      await db.put('projects', id, { ...current, captions: result.captions, detectedLanguage: result.language, transcriptSource: result.source, updatedAt: Date.now() });
      await useApp.getState().refresh();
    }
    task.done();
    if (location.hash === '#/setup/' + id) location.hash = '#/editor/' + id;
    else notify('Transcription complete · ' + name);
    if (result.warnings?.length) notify(result.warnings.join(' '));
  } catch (e) {
    task.fail(e);
    if ((e as Error).name !== 'AbortError') notify((e as Error).message);
  }
}
