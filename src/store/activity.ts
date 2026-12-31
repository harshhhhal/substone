import { create } from 'zustand';
import type { Progress } from '../services/api';

export interface Task extends Progress {
  id: string;
  name: string;
  projectId?: string;
  kind: 'transcription' | 'export' | 'proxy' | 'import';
  status: 'running' | 'queued' | 'completed' | 'failed' | 'cancelled';
  cancel?: () => void;
  url?: string;
}

export const active = (t: Task) => t.status === 'running' || t.status === 'queued';
export const useActivity = create<{ tasks: Task[] }>(() => ({ tasks: [] }));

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
