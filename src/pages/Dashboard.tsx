import { useRef, useState } from 'react';
import { useApp, useAnimations, findAnimation } from '../store/app';
import { Thumb } from '../components/Thumb';
import { LayoutGrid, List, Search, ArrowUpDown, FolderOpen, History, ArrowUpRight } from 'lucide-react';
import { Spinner } from '../components/Activity';
import { combineTasks, useActivity, active, taskProgress } from '../store/activity';
import { ProjectCover } from '../components/ProjectCover';
import { StudioPreview } from '../components/StudioPreview';
import './dashboard.css';
import { BUILT_IN_STYLES } from '../lib/styles';
import { isMediaFile } from '../lib/media';
import { Button, Icon, IconButton, Modal } from '../components/ui';
import { Shell } from '../components/Shell';

export function Dashboard() {
  const { projects, styles, animations: custom, createProject, createDemo, deleteProject, deleteStyle, deleteAnimation, notify } = useApp();
  const animations = useAnimations();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [doomed, setDoomed] = useState<{ id: string; name: string } | null>(null);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const { tasks, remote } = useActivity();
  const jobs = combineTasks(tasks, remote);
  const picker = useRef<HTMLInputElement>(null);

  const importFile = async (f: File) => {
    if (!isMediaFile(f)) return notify(`${f.name} isn't a video or audio file.`);
    setBusy(true);
    try { location.hash = `#/setup/${await createProject(name, f)}`; }
    catch (e) { notify((e as Error).message || "Couldn't import that file."); }
    finally { setBusy(false); }
  };
  const [layout, setLayout] = useState(() => localStorage.getItem('studio.layout') === 'list' ? 'list' : 'grid');
  const [order, setOrder] = useState('recent');
  const shown = projects.filter(p => p.name.toLowerCase().includes(query.trim().toLowerCase()));
  if (order === 'name') shown.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  if (order === 'duration') shown.sort((a, b) => b.duration - a.duration);

  return (
    <Shell dashboard>
      <section className={'studio-hero' + (over ? ' dropping' : '')}
        onDragOver={e => { e.preventDefault(); setOver(true); }}
        onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }}
        onDrop={e => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f && !busy) void importFile(f); }}>
        <svg className="sound-ribbon" aria-hidden viewBox="0 0 900 300" preserveAspectRatio="none">
          {Array.from({ length: 48 }, (_, i) => (
            <path key={i} d={`M0 ${270 + i * 2} C240 ${320 - i * 5}, 320 ${-170 + i * 12}, 580 ${120 + i * 3} S830 ${190 - i * 8}, 940 ${-50 + i * 4}`} />
          ))}
        </svg>
        <div className="relative">
          <h1>{over ? <>Drop to <em>import.</em></> : <>Create <em>captions.</em></>}</h1>
          <p>Drop a video or audio file here to get started.</p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <Button variant="primary" className="!px-4 !py-2.5" disabled={busy} onClick={() => picker.current!.click()}>{busy ? <Spinner /> : <Icon name="upload" />}{busy ? 'Reading file…' : 'Import video'}</Button>
            <Button className="try-demo !px-4 !py-2.5" onClick={async () => { location.hash = `#/editor/${await createDemo()}`; }}><Icon name="play" size={13} />Try the demo</Button>
          </div>
          {projects[0] && <a href={'#/editor/' + projects[0].id} className="resume-project">
            <History size={14} />Continue editing <strong>{projects[0].name}</strong><ArrowUpRight size={14} />
          </a>}
        </div>
        <StudioPreview />
        <input ref={picker} data-testid="media-input" type="file" accept="video/*,audio/*,.mkv" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void importFile(f); }} />
      </section>

      <div className="project-tools">
        <h2>Projects <span>{projects.length}</span></h2>
        <label className="project-search"><Search size={15} /><input aria-label="Search projects" placeholder="Search projects" type="search" value={query} onChange={e => setQuery(e.target.value)} /></label>
        <label className="project-sort"><ArrowUpDown size={14} />
          <select aria-label="Sort projects" value={order} onChange={e => setOrder(e.target.value)}>
            <option value="recent">Last edited</option><option value="name">Name</option><option value="duration">Duration</option>
          </select>
        </label>
        <div role="group" aria-label="Project layout" className="project-layout">
          {([['grid', LayoutGrid, 'Grid view'], ['list', List, 'List view']] as const).map(([id, View, label]) =>
            <button key={id} aria-label={label} title={label} aria-pressed={layout === id}
              onClick={() => { setLayout(id); localStorage.setItem('studio.layout', id); }}><View size={16} /></button>)}
        </div>
        <Button className="new-project" onClick={() => { setName(''); setCreating(true); }}><Icon name="plus" size={15} />New project</Button>
      </div>

      {!shown.length ? (
        <div className="project-empty">
          {projects.length ? <Search size={28} /> : <FolderOpen size={32} />}
          <h3>{projects.length ? 'No matching projects' : 'Ready for your first clip?'}</h3>
          {projects.length ? <Button variant="quiet" onClick={() => setQuery('')}>Clear search</Button>
            : <><p>Start with a video or audio file. Your projects will appear here.</p><Button disabled={busy} onClick={() => picker.current?.click()}><Icon name="plus" size={15} />Choose a file</Button></>}
        </div>
      ) : (
        <ul className={'project-library ' + layout}>
          {shown.map(p => {
            const job = jobs.find(t => t.projectId === p.id && active(t));
            const progress = job && taskProgress(job);
            return (
            <li key={p.id} data-testid="project" className="project-item">
              <a href={`#/editor/${p.id}`}>
                <ProjectCover project={p} />
                {job && progress && <span className="project-task">
                  <Spinner size={13} />{job.status === 'queued' ? 'Queued' : progress.download ? 'Downloading' : job.kind === 'export' ? 'Rendering' : job.kind === 'proxy' ? 'Converting preview' : job.kind === 'import' ? 'Importing' : 'Transcribing'}
                  {progress.percent > 0 && ' ' + progress.percent + '%'}
                </span>}
                <span className="project-info">
                  <strong title={p.name}>{p.name}</strong>
                  <span><Icon name="captions" size={14} />{p.captionCount} {p.captionCount === 1 ? 'caption' : 'captions'}</span>
                  <time dateTime={new Date(p.updatedAt).toISOString()} title={new Date(p.updatedAt).toLocaleString()}>
                    {new Date(p.updatedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                  </time>
                </span>
              </a>
              <IconButton icon="trash" size={15} label={`Delete ${p.name}`} className="remove-project" onClick={() => setDoomed(p)} />
            </li>
          ); })}
        </ul>
      )}

      {([['Saved styles', styles], ['Saved motion', custom]] as const).filter(([, list]) => list.length).map(([title, list]) => (
        <section key={title} className="mt-10">
          <h2 className="mb-3 text-base font-semibold">{title}</h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {list.map((item) => (
              <div key={item.id}>
                <Thumb style={'fontFamily' in item ? item : BUILT_IN_STYLES[0]} anim={'level' in item ? item : findAnimation(animations, 'clean')} text="Make it move" />
                <div className="mt-1 flex items-center justify-between"><span className="truncate">{item.name}</span><IconButton icon="trash" size={14} label={`Delete ${item.name}`} onClick={() => ('level' in item ? deleteAnimation : deleteStyle)(item.id)} /></div>
              </div>
            ))}
          </div>
        </section>
      ))}

      {creating && (
        <Modal title="New project" onClose={() => setCreating(false)}>
          <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); location.hash = `#/setup/${await createProject(name)}`; }}>
            <input autoFocus aria-label="Project name" className="w-full" value={name} onChange={(e) => setName(e.target.value)} placeholder="Project name" />
            <div className="flex justify-end"><button type="submit" className="studio-button rounded-full bg-cue px-4 py-2 font-semibold text-[#121316]">Create project</button></div>
          </form>
        </Modal>
      )}
      {doomed && (
        <Modal title={`Delete “${doomed.name}”?`} onClose={() => setDoomed(null)}>
          <p className="text-mute">Its captions and stored media copy are removed. Your original file is not touched.</p>
          <div className="flex justify-end gap-2"><Button onClick={() => setDoomed(null)}>Keep project</Button><Button variant="danger" onClick={async () => { await deleteProject(doomed.id); setDoomed(null); }}>Delete project</Button></div>
        </Modal>
      )}
    </Shell>
  );
}
