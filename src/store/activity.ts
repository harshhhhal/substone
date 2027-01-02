import { create } from 'zustand';
import type { Progress } from '../services/api';

export interface Task extends Progress {
  id: string;
  name: string;
  projectId?: string;
  model?: string;
  action?: 'download' | 'delete';
  kind: 'model' | 'transcription' | 'export' | 'proxy' | 'import';
  status: 'running' | 'queued' | 'completed' | 'failed' | 'cancelled';
  cancel?: () => void;
  url?: string;
}

export const active = (t: Task) => t.status === 'running' || t.status === 'queued';
interface ActivityState {
  tasks: Task[];
  remote: Task[];
  synced: boolean;
  offline: boolean;
  modelRevision: number;
  error: string;
}

export const useActivity = create<ActivityState>(() => ({
  tasks: [], remote: [], synced: false, offline: false, modelRevision: 0, error: '',
}));

export function modelName(id: string) {
  if (id === 'indic-core') return 'Indic-Transcribe Core';
  if (id === 'indic-flex') return 'Indic-Transcribe Flex';
  return 'Whisper ' + id[0].toUpperCase() + id.slice(1);
}

export function transferModel(t: Task) {
  return t.model ?? t.stage.match(/^Downloading (?:the )?(.+?) model/i)?.[1];
}

const api = import.meta.env.VITE_API_URL?.replace(/\/$/, '');
let generation = 0;

async function jobRequest(path: string, method = 'GET') {
  const res = await fetch(api + '/api/jobs' + path, { method, signal: AbortSignal.timeout(5000), cache: 'no-store' });
  if (!res.ok) throw new Error('Job information unavailable');
  return res.json();
}

async function cancelRemote(id: string) {
  try {
    await jobRequest('/' + id + '/cancel', 'POST');
    useActivity.setState({ error: '' });
  } catch {
    useActivity.setState({ error: 'Could not confirm cancellation. Check the connection and retry.' });
  }
  await refreshActivity();
}

function remoteTask(t: Task): Task {
  return { ...t, name: t.model ? modelName(t.model) : t.name, cancel: () => void cancelRemote(t.id) };
}

async function recordOutcome(task: Task) {
  try {
    const job = await jobRequest('/' + task.id);
    const status = job.cancelled ? 'cancelled' : job.status;
    const stage = job.cancelled ? 'Cancelled' : job.error || job.stage;
    useActivity.setState(({ tasks }) => ({
      tasks: [{ ...task, status, stage, cancel: undefined }, ...tasks.filter(active), ...tasks.filter(t => !active(t) && t.id !== task.id).slice(0, 5)],
    }));
  } catch {
    useActivity.setState({ error: 'Could not check the result for ' + task.name + '.' });
  }
}

// Include the accepted ID even if the worker finishes before the first poll.
export function trackModel(id: string, model: string, action: 'download' | 'delete') {
  const task = remoteTask({ id, model, action, name: model, kind: 'model', status: 'queued', stage: 'Queued', percent: 0 });
  useActivity.setState(({ remote }) => ({ remote: remote.some(t => t.id === id) ? remote : [...remote, task] }));
  void refreshActivity();
}

export async function refreshActivity() {
  if (!api) return;
  const ticket = ++generation;
  try {
    const jobs: Task[] = await jobRequest('');
    if (ticket !== generation) return;
    const { remote, modelRevision } = useActivity.getState();
    const finished = remote.filter(t => transferModel(t) && !jobs.some(j => j.id === t.id && transferModel(j)));
    useActivity.setState({ remote: jobs.map(remoteTask), synced: true, offline: false,
      modelRevision: modelRevision + Number(!!finished.length) });
    for (const task of finished) if (task.kind === 'model') void recordOutcome(task);
  } catch {
    if (ticket === generation) useActivity.setState({ offline: true });
  }
}

export function beginTask(task: Pick<Task, 'name' | 'kind' | 'projectId' | 'cancel' | 'id' | 'stage' | 'queued'>) {
  const initial: Task = { ...task, status: task.queued ? 'queued' : 'running', percent: 0 };
  useActivity.setState(({ tasks }) => ({ tasks: [initial, ...tasks.filter(t => t.id !== task.id)] }));
  function change(patch: Partial<Task>) {
    useActivity.setState(({ tasks }) => {
      const previous = tasks.find(t => t.id === task.id);
      if (!previous || !active(previous)) return { tasks };
      const next = { ...previous, ...patch };
      if (active(next)) return { tasks: tasks.map(t => t === previous ? next : t) };
      const others = tasks.filter(t => t !== previous);
      return { tasks: [next, ...others.filter(active), ...others.filter(t => !active(t)).slice(0, 5)] };
    });
  }
  return {
    progress: (p: Progress) => change({ ...p, status: p.queued ? 'queued' : 'running' }),
    done: (url?: string) => change({ status: 'completed', percent: 100, stage: 'Completed', cancel: undefined, url }),
    fail: (error: unknown) => {
      const cancelled = (error as Error)?.name === 'AbortError';
      change({ status: cancelled ? 'cancelled' : 'failed', stage: cancelled ? 'Cancelled' : (error as Error)?.message || 'Failed', cancel: undefined });
    },
  };
}

export function taskProgress(t: Progress) {
  // Downloading is one transcription stage. The backend's overall percentage
  // stays at 9 during this stage, so use the reported byte counts instead.
  const download = t.stage.match(/^Downloading (?:the )?(.+?) model.*?:\s*(\d+) of (?:about )?(\d+) MB/i);
  if (download && Number(download[3]) > 0) return {
    stage: download[1] + ' · ' + download[2] + ' / ~' + download[3] + ' MB',
    percent: Math.min(99, Math.round(Number(download[2]) * 100 / Number(download[3]))), download: true,
  };
  return { stage: t.stage, percent: t.percent, download: false };
}

export function combineTasks(tasks: Task[], remote: Task[]) {
  const tracked = new Set(tasks.map(t => t.jobId));
  return [...tasks, ...remote.filter(t => !tracked.has(t.id))];
}
