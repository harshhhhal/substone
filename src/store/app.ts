/** App-wide state: project list, saved presets, fonts and settings. */
import { create } from 'zustand';
import { useMemo } from 'react';
import type { AnimationPreset, CaptionStyle, ExportSettings, Project, TranscriptionSettings, MediaInfo } from '../types';
import { db } from '../lib/db';
import { uid } from '../lib/util';
import { BUILT_IN_STYLES, DEFAULT_GROUPING, DEFAULT_TRANSCRIPTION } from '../lib/styles';
import { BUILT_IN_ANIMATIONS, resolveMotion } from '../lib/animation';
import { loadMedia } from '../services/media';
import { sampleCaptions } from '../lib/sample';
import { withTemplate } from '../lib/apply';
import { restoreTemplateFavorites, TEMPLATES } from '../lib/templates';

export interface Settings { autosave: boolean; showSafeMargins: boolean; defaultModel: TranscriptionSettings['model']; defaultLanguage: string; defaultDevice: 'cuda' | 'cpu' }
export interface ProjectSummary { id: string; name: string; updatedAt: number; duration: number; mediaName: string | null; captionCount: number; preview: string }
export interface LocalFont { id: string; family: string; file: string }

const SETTINGS: Settings = { autosave: true, showSafeMargins: false, defaultModel: 'auto', defaultLanguage: 'Auto', defaultDevice: 'cuda' };

interface AppState {
  ready: boolean;
  projects: ProjectSummary[];
  styles: CaptionStyle[];
  animations: AnimationPreset[];
  fonts: LocalFont[];
  favoriteFonts: string[];
  favoriteTemplates: string[];
  settings: Settings;
  toast: string | null;
  notify: (m: string) => void;
  init: () => Promise<void>;
  refresh: () => Promise<void>;
  createProject: (name: string, file?: File | null) => Promise<string>;
  createDemo: () => Promise<string>;
  deleteProject: (id: string) => Promise<void>;
  saveStyle: (s: CaptionStyle) => void;
  deleteStyle: (id: string) => void;
  saveAnimation: (a: AnimationPreset) => void;
  deleteAnimation: (id: string) => void;
  importFont: (f: File) => Promise<string>;
  deleteFont: (id: string) => Promise<void>;
  toggleTemplateFavorite: (id: string) => void;
  toggleFavorite: (family: string) => void;
  setSettings: (s: Partial<Settings>) => void;
}

export const DEFAULT_EXPORT: ExportSettings = { kind: 'video', format: 'MP4', codec: 'H.264', resolution: 'Original', customWidth: 1920, customHeight: 1080, frameRate: 'Original', quality: 20, burnIn: true };

const persist = (key: string, value: unknown) => void db.put('kv', key, value).catch(() => useApp.getState().notify("Couldn't save to browser storage. Free some disk space and try again."));

const summarize = (p: Project): ProjectSummary => ({ id: p.id, name: p.name, updatedAt: p.updatedAt, duration: p.duration, mediaName: p.media?.name ?? null, captionCount: p.captions.length, preview: p.captions[0]?.words.map((w) => w.text).join(' ') ?? '' });

async function loadFont(id: string, family: string) {
  const blob = await db.get<Blob>('blobs', `font:${id}`);
  if (!blob) return;
  const face = new FontFace(family, await blob.arrayBuffer());
  await face.load();
  document.fonts.add(face);
}

export const mediaKey = (projectId: string) => `media:${projectId}`;

function blank(name: string, media: MediaInfo | null, settings: Settings): Project {
  const now = Date.now();
  return {
    id: uid('prj'), name: name.trim() || 'Untitled project', createdAt: now, updatedAt: now, media,
    duration: media?.duration || 30,
    transcription: { ...DEFAULT_TRANSCRIPTION, model: settings.defaultModel, language: settings.defaultLanguage, device: settings.defaultDevice, computeType: settings.defaultDevice === 'cpu' ? 'int8' : 'int8_float16' },
    transcriptSource: 'none', grouping: { ...DEFAULT_GROUPING }, captions: [], styles: structuredClone(BUILT_IN_STYLES), exports: [],
  };
}

export const useApp = create<AppState>((set, get) => ({
  ready: false, projects: [], styles: [], animations: [], fonts: [], favoriteFonts: [], favoriteTemplates: [], settings: SETTINGS, toast: null,
  notify: (m) => {
    set({ toast: m });
    // Longer messages, such as backend errors, stay up long enough to be read.
    setTimeout(() => get().toast === m && set({ toast: null }), Math.max(4500, Math.min(20000, m.length * 70)));
  },
  init: async () => {
    await db.reconcile().catch(() => undefined);
    const [styles, animations, fonts, favoriteFonts, settings, favoriteTemplates] = await Promise.all(['styles', 'animations', 'fonts', 'favorites', 'settings', 'favoriteTemplates'].map((k) => db.get('kv', k)));
    const list = (fonts as LocalFont[]) ?? [];
    await Promise.all(list.map((f) => loadFont(f.id, f.family).catch(() => undefined)));
    set({ favoriteTemplates: Array.isArray(favoriteTemplates) ? restoreTemplateFavorites(favoriteTemplates) : [],
      styles: (styles as CaptionStyle[]) ?? [], animations: (animations as AnimationPreset[]) ?? [], fonts: list, favoriteFonts: (favoriteFonts as string[]) ?? [], settings: { ...SETTINGS, ...(settings as Settings) } });
    await get().refresh();
    set({ ready: true });
  },
  refresh: async () => set({ projects: (await db.all<Project>('projects')).map(summarize).sort((a, b) => b.updatedAt - a.updatedAt) }),
  createProject: async (name, file) => {
    const loaded = file ? await loadMedia(file) : null;
    const p = blank(name || file?.name.replace(/\.[^.]+$/, '') || '', loaded?.info ?? null, get().settings);
    if (loaded) await db.put('blobs', mediaKey(p.id), loaded.blob);
    await db.put('projects', p.id, p);
    await get().refresh();
    return p.id;
  },
  createDemo: async () => {
    const p = blank('Demo: channel intro', null, get().settings);
    p.duration = 24;
    p.captions = sampleCaptions('English', p.duration, p.grouping, 'bold_white', 'word_pop');
    p.transcriptSource = 'sample';
    Object.assign(p, withTemplate(p, TEMPLATES.find((x) => x.name === 'Studio Pill')!, 'all'));
    await db.put('projects', p.id, p);
    await get().refresh();
    return p.id;
  },
  deleteProject: async (id) => {
    await Promise.all([db.del('projects', id), db.del('blobs', mediaKey(id))]);
    try { localStorage.removeItem(`journal:${id}`); } catch { /* storage unavailable */ }
    await get().refresh();
  },
  saveStyle: (s) => {
    const styles = [...get().styles.filter((x) => x.id !== s.id), s];
    set({ styles });
    persist('styles', styles);
  },
  deleteStyle: (id) => {
    const styles = get().styles.filter((x) => x.id !== id);
    set({ styles });
    persist('styles', styles);
  },
  saveAnimation: (a) => {
    const next = { ...a, builtIn: false };
    const list = get().animations;
    const animations = list.some((x) => x.id === a.id) ? list.map((x) => (x.id === a.id ? next : x)) : [...list, next];
    set({ animations });
    persist('animations', animations);
  },
  deleteAnimation: (id) => {
    const animations = get().animations.filter((x) => x.id !== id);
    set({ animations });
    persist('animations', animations);
  },
  importFont: async (file) => {
    if (!/\.(ttf|otf)$/i.test(file.name)) throw new Error('Choose a .ttf or .otf font file.');
    const id = uid('font');
    const family = file.name.replace(/\.(ttf|otf)$/i, '').replace(/["\\]/g, '');
    await db.put('blobs', `font:${id}`, file);
    try {
      await loadFont(id, family);
    } catch {
      await db.del('blobs', `font:${id}`);
      throw new Error(`${file.name} isn't a readable font file.`);
    }
    const fonts = [...get().fonts.filter((f) => f.family !== family), { id, family, file: file.name }];
    set({ fonts });
    persist('fonts', fonts);
    return family;
  },
  deleteFont: async (id) => {
    const fonts = get().fonts.filter((f) => f.id !== id);
    set({ fonts });
    persist('fonts', fonts);
    await db.del('blobs', `font:${id}`);
  },
  toggleTemplateFavorite: (id) => {
    const current = get().favoriteTemplates;
    const favoriteTemplates = current.includes(id) ? current.filter(x => x !== id) : [id, ...current];
    set({ favoriteTemplates });
    persist('favoriteTemplates', favoriteTemplates);
  },
  toggleFavorite: (family) => {
    const f = get().favoriteFonts;
    const favoriteFonts = f.includes(family) ? f.filter((x) => x !== family) : [...f, family];
    set({ favoriteFonts });
    persist('favorites', favoriteFonts);
  },
  setSettings: (patch) => {
    const settings = { ...get().settings, ...patch };
    set({ settings });
    persist('settings', settings);
  },
}));

export const useAnimations = (projectPresets?: AnimationPreset[]) => {
  const custom = useApp((s) => s.animations);
  return useMemo(() => [...BUILT_IN_ANIMATIONS, ...(projectPresets ?? []), ...custom], [custom, projectPresets]);
};
export const findAnimation = (list: AnimationPreset[], id: string) => resolveMotion(list, id) ?? BUILT_IN_ANIMATIONS.find((a) => a.id === 'clean')!;
