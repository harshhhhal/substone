/**
 * The single seam between the UI and the backend.
 * Without VITE_API_URL the app uses a mock that simulates jobs in the browser.
 * With it, the app talks to the FastAPI endpoints listed in docs/BACKEND_CONTRACT.md.
 */
import type { AnimationPreset, Caption, ExportSettings, Project } from '../types';
import { sampleCaptions } from '../lib/sample';

export interface Progress { stage: string; percent: number; jobId?: string; queued?: boolean }
/** Extra fields of GET /api/system/gpu. A backend that only sends `name` is still accepted. */
export interface SystemInfo {
  models?: { id: string; downloaded: boolean; download_mb: number }[];
  indic_runtime?: boolean;
  allow_model_download?: boolean;
  app_version?: string;
  automatic_updates?: boolean;
  name: string | null;
  processing_mode?: string;
  gpu?: { name: string; vram_total_mb: number; vram_free_mb: number; driver: string } | null;
  recommended?: { model: string; device: string; compute_type: string; reason: string };
  last_run?: { model: string; device: string; computeType: string } | null;
  issues?: string[];
  alignment?: { available: boolean; reason: string };
  rendering?: { available: boolean; reason: string };
  ffmpeg?: { available: boolean; version: string | null };
}
/** `configured` says a backend address is set, whether or not it answers. */
export interface SystemStatus { connected: boolean; configured: boolean; gpu: string | null; message: string; info?: SystemInfo }
export interface TranscribeResult { language?: string; captions: Caption[]; source: 'sample' | 'backend'; warnings?: string[] }
export interface RenderResult { status: 'completed' | 'simulated'; url?: string }

export type IndicProfile = 'core' | 'flex';
export type AccessAction = IndicProfile | 'login' | 'status' | 'cancel';
export type AccessResult = { state: 'pending'; code: string; url: string } |
  { state: 'idle' | 'signed_out' | 'restricted' | 'connected' | 'ready' | 'denied' | 'expired' | 'unavailable' | 'disabled' };

export interface Backend {
  indicAccess?(action: AccessAction): Promise<AccessResult>;
  romanize?(words: string[], language: string): Promise<string[]>;
  manageModel?(name: string, action: 'download' | 'delete', progress: (p: Progress) => void, signal: AbortSignal): Promise<void>;
  checkUpdate?(): Promise<{ state: 'current' | 'installing' | 'manual'; version: string; latest: string }>;
  status(): Promise<SystemStatus>;
  transcribe(project: Project, file: Blob | null, onProgress: (p: Progress) => void, signal: AbortSignal): Promise<TranscribeResult>;
  render(project: Project, settings: ExportSettings, file: Blob | null, onProgress: (p: Progress) => void, signal: AbortSignal, animations?: AnimationPreset[]): Promise<RenderResult>;
  /** A copy of a file this browser can't play, converted to MP4. Only a real backend has this. */
  makePreview?(file: File, onProgress: (p: Progress) => void): Promise<Blob>;
}

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(new DOMException('Cancelled', 'AbortError'));
    const t = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => { clearTimeout(t); reject(new DOMException('Cancelled', 'AbortError')); }, { once: true });
  });

async function simulate(stages: string[], onProgress: (p: Progress) => void, signal: AbortSignal) {
  const steps = stages.length * 6;
  for (let i = 1; i <= steps; i++) {
    await sleep(90, signal);
    onProgress({ stage: stages[Math.ceil(i / 6) - 1], percent: Math.round((i / steps) * 100) });
  }
}

export const mockBackend: Backend = {
  async status() {
    return { connected: false, configured: false, gpu: null, message: 'No backend connected. Transcription and video rendering are simulated.' };
  },
  async transcribe(project, _file, onProgress, signal) {
    await simulate(['Extracting audio', 'Loading model', 'Transcribing', 'Aligning words', 'Building captions'], onProgress, signal);
    const style = project.styles[0].id;
    return { captions: sampleCaptions(project.transcription.language, project.duration, project.grouping, style, 'word_pop'), source: 'sample' };
  },
  async render(_project, _settings, _file, onProgress, signal) {
    await simulate(['Preparing composition', 'Rendering captions', 'Encoding video', 'Finishing'], onProgress, signal);
    return { status: 'simulated' };
  },
};

export function httpBackend(base: string): Backend {
  const root = base.replace(/\/$/, '');
  const request = async (path: string, init?: RequestInit): Promise<Response> => {
    let res: Response;
    try {
      res = await fetch(root + path, init);
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e;
      throw new Error(`Can't reach the backend at ${root}. Check that its window is still open.`);
    }
    if (!res.ok) {
      const text = await res.text();
      let detail: unknown;
      try { detail = JSON.parse(text).detail; } catch { /* not JSON */ }
      throw new Error(typeof detail === 'string' ? detail : `Backend returned ${res.status} for ${path}: ${text.slice(0, 200)}`);
    }
    return res;
  };
  const call = async (path: string, init?: RequestInit) => (await request(path, init)).json();
  const json = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const importMedia = async (file: Blob | null, name: string, signal?: AbortSignal): Promise<string | null> => {
    if (!file) return null;
    const form = new FormData();
    form.append('file', file, name);
    return (await call('/api/media/import', { method: 'POST', body: form, signal })).id;
  };
  /** Poll a job until it ends. Aborting also cancels the job on the backend. */
  const follow = async (path: string, onProgress: (p: Progress) => void, signal: AbortSignal) => {
    const stop = () => void fetch(`${root}${path}/cancel`, { method: 'POST', keepalive: true }).catch(() => undefined);
    signal.addEventListener('abort', stop, { once: true });
    try {
      if (signal.aborted) {
        stop();
        throw new DOMException('Cancelled', 'AbortError');
      }
      for (;;) {
        const job = await call(path, { signal });
        onProgress({ stage: job.stage ?? job.status, percent: job.progress ?? 0, jobId: job.job_id, queued: job.status === 'queued' });
        if (job.status === 'completed') return job;
        if (job.cancelled || job.status === 'cancelled') throw new DOMException('Cancelled', 'AbortError');
        if (job.status === 'failed') throw new Error(job.error ?? 'The job failed on the backend.');
        await sleep(700, signal);
      }
    } finally {
      signal.removeEventListener('abort', stop);
    }
  };
  return {
    romanize: (words, language) => call('/api/romanize', json({ words, language })),
    indicAccess: action => call('/api/system/indic-access/' + action, { ...json({}), signal: AbortSignal.timeout(30000) }),
    async manageModel(name, action, progress, signal) {
      const { job_id } = await call(`/api/system/models/${name}/${action}`, json({}));
      await follow(`/api/jobs/${job_id}`, progress, signal);
    },
    checkUpdate: () => call('/api/system/update', { ...json({}), signal: AbortSignal.timeout(20000) }),
    async status() {
      try {
        const g = (await call('/api/system/gpu')) as SystemInfo;
        return { connected: true, configured: true, gpu: g.name ?? null, info: g, message: g.name ? `Backend connected: ${g.name}` : 'Backend connected, using CPU.' };
      } catch {
        return { connected: false, configured: true, gpu: null, message: `Can't reach the backend at ${root}. Run start.bat in the project folder.` };
      }
    },
    async transcribe(project, file, onProgress, signal) {
      onProgress({ stage: 'Copying the file to the backend', percent: 0 });
      const mediaId = await importMedia(file, project.media?.name ?? 'media', signal);
      if (!mediaId) throw new Error('Import a video or audio file before transcribing.');
      // Not abortable: the job id is needed to cancel a job the backend has already accepted.
      const { job_id } = await call('/api/transcribe', json({ media_id: mediaId, project_id: project.id, settings: project.transcription, grouping: project.grouping }));
      const job = await follow(`/api/jobs/${job_id}`, onProgress, signal);
      const style = project.styles[0].id;
      const captions = (job.result.captions as Caption[]).map((c) => ({ ...c, styleId: c.styleId || style, animationId: c.animationId || 'word_pop' }));
      return { captions, language: job.result.transcription?.language, source: 'backend', warnings: job.result.warnings ?? [] };
    },
    async render(project, settings, file, onProgress, signal, animations) {
      onProgress({ stage: 'Preparing media', percent: 0 });
      const mediaId = await importMedia(file, project.media?.name ?? 'media', signal);
      const { job_id } = await call('/api/export', json({ media_id: mediaId, project: { ...project, exports: [] }, settings, animations }));
      const job = await follow(`/api/export/${job_id}`, onProgress, signal);
      return { status: 'completed', url: job.url ? new URL(job.url, root).href : undefined };
    },
    async makePreview(file, onProgress) {
      const mediaId = (await importMedia(file, file.name))!;
      const { job_id } = await call(`/api/media/${mediaId}/proxy`, { method: 'POST' });
      await follow(`/api/jobs/${job_id}`, onProgress, new AbortController().signal);
      return (await request(`/api/media/${mediaId}/proxy`)).blob();
    },
  };
}

const url = import.meta.env?.VITE_API_URL as string | undefined;
export const backend: Backend = url ? httpBackend(url) : mockBackend;
