import { useEffect, useRef, useState } from 'react';
import { Activity, AudioLines, Check, CircleAlert, CircleX, Clock3, Download, Film, FolderInput, LoaderCircle, X } from 'lucide-react';
import { active, combineTasks, modelName, refreshActivity, transferModel, taskProgress, useActivity, type Task } from '../store/activity';

const labels = { model: 'Model download', export: 'Video render', transcription: 'Transcription', proxy: 'Preview conversion', import: 'Media import' };
export function Spinner({ size = 16 }: { size?: number }) {
  return <LoaderCircle aria-hidden size={size} className="studio-spin shrink-0" />;
}
export function Loading({ children }: { children: string }) {
  return <div className="studio-loading" role="status"><Spinner size={22} />{children}</div>;
}

export function TaskRow({ task }: { task: Task }) {
  const { percent, stage, download } = taskProgress(task);
  const progress = download || (task.kind !== 'model' && percent > 0) ? percent : undefined;
  const running = task.status === 'running';
  const model = transferModel(task);
  const Icon = model && task.action !== 'delete' ? Download : { model: CircleX, transcription: AudioLines, export: Film, proxy: Film, import: FolderInput }[task.kind];
  const label = task.action === 'delete' ? 'Remove model' : model ? 'Model download' : labels[task.kind];
  const title = model ? modelName(model) : label;
  const detail = task.kind === 'model' ? label : model ? 'Transcription · ' + task.name : task.name;
  return (
    <li className="task-row" data-state={task.status}>
      <span className="task-icon"><Icon size={16} /></span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <strong className="min-w-0 wrap-anywhere" title={title}>{title}</strong>
          <span className="ml-auto flex shrink-0 items-center gap-1 text-xs">
            {running ? progress !== undefined ? progress + '%' : <Spinner size={14} />
              : task.status === 'queued' ? <><Clock3 size={13} />Queued</>
              : task.status === 'completed' ? <Check size={16} />
              : task.status === 'failed' ? <CircleAlert size={15} /> : <CircleX size={15} />}
          </span>
        </div>
        <p className="truncate" title={detail}>{detail}</p>
        {running && <progress aria-label={title} max={100} value={progress} />}
        {(task.status !== 'completed' && stage !== 'Queued') && <p className="task-stage" title={stage}>{download ? stage.split(' · ')[1] : stage}</p>}
        {task.url && <a className="text-pick" href={task.url} download>Download video</a>}
      </div>
      {active(task) && task.cancel && <button type="button" className="task-cancel" aria-label={'Cancel ' + (task.kind === 'model' ? title : labels[task.kind] + ' for ' + task.name)} onClick={task.cancel}>Cancel</button>}
    </li>
  );
}

export function ActivityButton() {
  const { tasks, remote, offline, error } = useActivity();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let stopped = false;
    let timer: number;
    async function poll() {
      await refreshActivity();
      if (!stopped) timer = window.setTimeout(poll, open || useActivity.getState().remote.length ? 1000 : 3000);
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
        {!ongoing.length && <div className="activity-idle"><Check size={16} />{offline ? 'Checking activity…' : 'No active tasks'}</div>}
        <ul>{ongoing.map(t => <TaskRow key={t.id} task={t} />)}</ul>
        {!!recent.length && <>
          <div className="activity-recent">Recent<button onClick={() => useActivity.setState({ tasks: tasks.filter(active) })}>Clear</button></div>
          <ul>{recent.map(t => <TaskRow key={t.id} task={t} />)}</ul>
        </>}
        {error && <p role="alert" className="text-bad">{error}</p>}
        {offline && <p className="mt-2 text-xs text-mute">Connection lost. Activity may be out of date.</p>}
      </section>}
    </div>
  );
}
