import { useEffect, useRef, useState } from 'react';
import { Activity, AudioLines, Check, CircleAlert, CircleX, Clock3, Download, Film, FolderInput, LoaderCircle, X } from 'lucide-react';
import { active, combineTasks, taskProgress, useActivity, type Task } from '../store/activity';

const api = import.meta.env.VITE_API_URL?.replace(/\/$/, '');
const labels = { export: 'Video render', transcription: 'Transcription', proxy: 'Preview conversion', import: 'Media import' };
export function Spinner({ size = 16 }: { size?: number }) {
  return <LoaderCircle aria-hidden size={size} className="studio-spin shrink-0" />;
}
export function Loading({ children }: { children: string }) {
  return <div className="studio-loading" role="status"><Spinner size={22} />{children}</div>;
}

function TaskRow({ task }: { task: Task }) {
  const { percent, stage, download } = taskProgress(task);
  const running = task.status === 'running';
  const Icon = download ? Download : { transcription: AudioLines, export: Film, proxy: Film, import: FolderInput }[task.kind];
  const label = download ? 'Model download' : labels[task.kind];
  return (
    <li className="task-row" data-state={task.status}>
      <span className="task-icon"><Icon size={16} /></span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <strong className="truncate">{label}</strong>
          <span className="ml-auto flex items-center gap-1 text-xs">
            {running ? percent > 0 || download ? percent + '%' : <Spinner size={14} />
              : task.status === 'queued' ? <><Clock3 size={13} />Queued</>
              : task.status === 'completed' ? <Check size={16} />
              : task.status === 'failed' ? <CircleAlert size={15} /> : <CircleX size={15} />}
          </span>
        </div>
        <p className="truncate" title={task.name}>{task.name}</p>
        {running && <progress aria-label={label} max={100} value={percent || undefined} />}
        {(task.status !== 'completed' && stage !== 'Queued') && <p className="task-stage" title={stage}>{stage}</p>}
        {task.url && <a className="text-pick" href={task.url} download>Download video</a>}
      </div>
      {active(task) && task.cancel && <button aria-label={'Cancel ' + label + ' for ' + task.name} title="Cancel" onClick={task.cancel}><X size={14} /></button>}
    </li>
  );
}

export function ActivityButton() {
  const tasks = useActivity(s => s.tasks);
  const [remote, setRemote] = useState<Task[]>([]);
  const [open, setOpen] = useState(false);
  const [offline, setOffline] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!api) return;
    let stopped = false;
    let timer: number;
    async function poll() {
      try {
        const res = await fetch(api + '/api/jobs', { signal: AbortSignal.timeout(4000), cache: 'no-store' });
        if (!res.ok) throw new Error('Job list unavailable');
        const jobs = await res.json();
        if (!stopped) { setRemote(jobs); setOffline(false); }
      } catch {
        if (!stopped) { setRemote([]); setOffline(true); }
      }
      if (!stopped) timer = window.setTimeout(poll, open ? 1300 : 6500);
    }
    void poll();
    return () => { stopped = true; clearTimeout(timer); };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.stopPropagation(); setOpen(false); trigger.current?.focus(); }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', keyboard, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', keyboard, true);
    };
  }, [open]);
  const ongoing = combineTasks(tasks, remote).filter(active).sort((a,b) => Number(b.status === 'running') - Number(a.status === 'running'));
  const recent = tasks.filter(t => !active(t));
  return (
    <div className="activity" ref={root}>
      <button ref={trigger} type="button" className="activity-trigger" aria-label="Background activity" aria-expanded={open}
        title={'Background activity (' + ongoing.length + ')'} onClick={() => setOpen(!open)}>
        <Activity size={18} />
        {ongoing.length > 0 && <><span className="activity-orbit" /><span className="activity-count">{ongoing.length}</span></>}
      </button>
      {open && <section className="activity-panel" aria-label="Background activity">
        <div className="flex items-center justify-between"><h2>Background activity</h2>
          <button aria-label="Close activity" onClick={() => { setOpen(false); trigger.current?.focus(); }}><X size={16} /></button>
        </div>
        {!ongoing.length && <div className="activity-idle"><Check size={16} />{offline ? 'No tasks in this tab' : 'No active tasks'}</div>}
        <ul>{ongoing.map(t => <TaskRow key={t.id} task={t} />)}</ul>
        {!!recent.length && <>
          <div className="activity-recent">Recent<button onClick={() => useActivity.setState({ tasks: tasks.filter(active) })}>Clear</button></div>
          <ul>{recent.map(t => <TaskRow key={t.id} task={t} />)}</ul>
        </>}
        {offline && <p className="mt-2 text-xs text-mute">Showing this tab only. Backend activity unavailable.</p>}
      </section>}
    </div>
  );
}
