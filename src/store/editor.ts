/** The open project, its undo history, selection, playback clock and saving. */
import { create } from 'zustand';
import type { Caption, Project } from '../types';
import { db } from '../lib/db';
import { clamp } from '../lib/util';
import { mediaKey, useApp } from './app';
import { isRunning } from '../services/queue';

type Doc = Pick<Project, 'captions' | 'styles' | 'grouping'>;
const docOf = (p: Project): Doc => ({ captions: p.captions, styles: p.styles, grouping: p.grouping });
const LIMIT = 100;
export interface Audition { kind: 'template' | 'animation'; id: string; from: number; to: number; back: number }

interface EditorState {
  project: Project | null;
  mediaUrl: string | null;
  mediaBlob: Blob | null;
  recovered: Project | null;
  past: Doc[];
  future: Doc[];
  lastKey: string;
  lastAt: number;
  saveState: 'saved' | 'unsaved' | 'saving' | 'error';
  selected: string[];
  selectedWords: string[];
  time: number;
  playing: boolean;
  seekId: number;
  /** A look or motion being tried on the video. Nothing is saved until it is applied. */
  audition: Audition | null;
  tryOn: (kind: Audition['kind'], id: string) => void;
  endAudition: () => void;
  load: (id: string) => Promise<boolean>;
  close: () => Promise<void>;
  /** Change captions, styles or grouping. Calls with the same key in quick succession undo as one step. */
  edit: (fn: (d: Doc) => Partial<Doc>, key?: string) => void;
  /** Change things that undo should not touch (settings, export history). */
  patch: (p: Partial<Project>) => void;
  undo: () => void;
  redo: () => void;
  save: () => Promise<void>;
  restore: () => void;
  discardRecovery: () => void;
  select: (ids: string[], words?: string[]) => void;
  seek: (t: number) => void;
  setPlaying: (p: boolean) => void;
}

let saveTimer: ReturnType<typeof setTimeout> | undefined;
let journalTimer: ReturnType<typeof setTimeout> | undefined;
const journalKey = (id: string) => `journal:${id}`;

function writeJournal() {
  const { project, saveState } = useEditor.getState();
  if (!project || saveState === 'saved') return;
  try { localStorage.setItem(journalKey(project.id), JSON.stringify(project)); } catch { /* quota: autosave still applies */ }
}

function touched() {
  clearTimeout(journalTimer);
  journalTimer = setTimeout(writeJournal, 250);
  clearTimeout(saveTimer);
  if (useApp.getState().settings.autosave) saveTimer = setTimeout(() => void useEditor.getState().save(), 900);
}

export const useEditor = create<EditorState>((set, get) => ({
  project: null, mediaUrl: null, mediaBlob: null, recovered: null, past: [], future: [], lastKey: '', lastAt: 0,
  saveState: 'saved', selected: [], selectedWords: [], time: 0, playing: false, seekId: 0, audition: null,

  load: async (id) => {
    if (get().project?.id === id) return true;
    await get().close();
    const stored = await db.get<Project>('projects', id);
    if (!stored) return false;
    // Renders do not survive a reload, so close out any that were still pending.
    const project = { ...stored, exports: stored.exports.map((r) => (!isRunning(r.id) && (r.status === 'queued' || r.status === 'rendering') ? { ...r, status: 'cancelled' as const } : r)) };
    const blob = (await db.get<Blob>('blobs', mediaKey(id))) ?? null;
    let recovered: Project | null = null;
    try {
      const j = JSON.parse(localStorage.getItem(journalKey(id)) ?? 'null') as Project | null;
      if (j && j.updatedAt > project.updatedAt) recovered = j;
    } catch { /* ignore a damaged journal */ }
    set({ project, mediaBlob: blob, mediaUrl: blob ? URL.createObjectURL(blob) : null, recovered, audition: null, past: [], future: [], selected: [], selectedWords: [], time: project.captions[0] ? Math.min(project.captions[0].end - 0.05, project.captions[0].start + 0.8) : 0, playing: false, saveState: 'saved', seekId: get().seekId + 1 });
    return true;
  },
  close: async () => {
    const { project, mediaUrl, saveState } = get();
    clearTimeout(saveTimer);
    if (project && saveState !== 'saved') {
      if (useApp.getState().settings.autosave) await get().save();
      else writeJournal();
    }
    if (mediaUrl) URL.revokeObjectURL(mediaUrl);
    set({ project: null, mediaUrl: null, mediaBlob: null, playing: false, audition: null });
  },
  edit: (fn, key = '') => {
    const { project, past, lastKey, lastAt } = get();
    if (!project) return;
    const now = Date.now();
    const merge = key !== '' && key === lastKey && now - lastAt < 800;
    set({
      project: { ...project, ...fn(docOf(project)), updatedAt: now },
      past: merge ? past : [...past.slice(-LIMIT + 1), docOf(project)],
      future: [], lastKey: key, lastAt: now, saveState: 'unsaved',
    });
    touched();
  },
  patch: (p) => {
    const project = get().project;
    if (!project) return;
    set({ project: { ...project, ...p, updatedAt: Date.now() }, saveState: 'unsaved' });
    touched();
  },
  undo: () => {
    const { project, past, future } = get();
    if (!project || !past.length) return;
    set({ project: { ...project, ...past[past.length - 1], updatedAt: Date.now() }, past: past.slice(0, -1), future: [docOf(project), ...future], lastKey: '', saveState: 'unsaved' });
    touched();
  },
  redo: () => {
    const { project, past, future } = get();
    if (!project || !future.length) return;
    set({ project: { ...project, ...future[0], updatedAt: Date.now() }, past: [...past, docOf(project)], future: future.slice(1), lastKey: '', saveState: 'unsaved' });
    touched();
  },
  save: async () => {
    const project = get().project;
    if (!project) return;
    clearTimeout(saveTimer);
    set({ saveState: 'saving' });
    try {
      await db.put('projects', project.id, project);
      if (get().project === project) {
        set({ saveState: 'saved' });
        try { localStorage.removeItem(journalKey(project.id)); } catch { /* ignore */ }
      } else set({ saveState: 'unsaved' });
      void useApp.getState().refresh();
    } catch {
      set({ saveState: 'error' });
      useApp.getState().notify("Couldn't save the project. Free some disk space, then press Save.");
    }
  },
  restore: () => {
    const { recovered, project } = get();
    if (!recovered || !project) return;
    set({ project: { ...recovered, updatedAt: Date.now() }, past: [docOf(project)], recovered: null, saveState: 'unsaved' });
    touched();
  },
  discardRecovery: () => {
    const p = get().project;
    if (p) try { localStorage.removeItem(journalKey(p.id)); } catch { /* ignore */ }
    set({ recovered: null });
  },
  tryOn: (kind, id) => {
    const { project, selected, time, audition, seekId } = get();
    const c = project && focusCaption(project, selected, time);
    if (!project || !c) return useApp.getState().notify('Add a caption first, then preview looks on your video.');
    const from = Math.max(0, c.start - 0.1);
    set({ audition: { kind, id, from, to: Math.min(project.duration, c.end + 0.15), back: audition?.back ?? time }, time: from, seekId: seekId + 1, playing: true });
  },
  endAudition: () => {
    const { audition, seekId } = get();
    if (audition) set({ audition: null, playing: false, time: audition.back, seekId: seekId + 1 });
  },
  select: (selected, selectedWords = []) => set({ selected, selectedWords }),
  seek: (t) => set((s) => ({ time: clamp(t, 0, s.project?.duration ?? 0), seekId: s.seekId + 1 })),
  setPlaying: (playing) => set((s) => (playing && s.project && s.time >= s.project.duration - 0.05 ? { playing, time: 0, seekId: s.seekId + 1 } : { playing })),
}));

window.addEventListener('beforeunload', writeJournal);

/** The caption the inspector acts on: the selection, else the one on screen, else the first. */
export function focusCaption(p: Project, selected: string[], time: number): Caption | undefined {
  return p.captions.find((c) => selected.includes(c.id)) ?? p.captions.find((c) => time >= c.start && time < c.end) ?? p.captions[0];
}
export { styleOf } from '../lib/styles';
