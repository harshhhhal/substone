import { useTheme } from '../components/ThemeButton';
import { useEffect, useState } from 'react';
import { ArrowUpRight, Cpu, Keyboard, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { backend, type IndicProfile, type SystemStatus } from '../services/api';
import { IndicAccess } from '../components/IndicAccess';
import { confirmAction } from '../components/Prompt';
import { active, combineTasks, modelName, trackModel, transferModel, useActivity } from '../store/activity';
import { Spinner, TaskRow } from '../components/Activity';
import { useApp } from '../store/app';
import { LANGUAGES } from '../lib/styles';
import { Button, Segmented, Select, Toggle } from '../components/ui';
import { Shell, useStatus } from '../components/Shell';

const KEYS = [['Space', 'Play or pause'], ['Left / Right', 'Move 1 second (Shift: 5 seconds)'], ['Home / End', 'Start or end'], ['Ctrl+Z', 'Undo'], ['Ctrl+Y or Ctrl+Shift+Z', 'Redo'], ['Ctrl+S', 'Save'], ['Delete', 'Delete selected captions'], ['Esc', 'Clear selection']];

function Models({ info }: { info: NonNullable<SystemStatus['info']> }) {
  const { remote, tasks, synced, offline, modelRevision, error } = useActivity();
  const [inventory, setInventory] = useState({ models: info.models, runtime: info.indic_runtime, revision: modelRevision });
  const [selection, setSelection] = useState('');
  const firstModel = remote.map(transferModel).find(Boolean);
  useEffect(() => {
    if (firstModel && !selection) setSelection(firstModel);
  }, [firstModel, selection]);
  const [access, setAccess] = useState<IndicProfile>();
  const [pending, setPending] = useState('');
  const [message, setMessage] = useState('');
  const refreshing = inventory.revision !== modelRevision;
  useEffect(() => {
    if (!refreshing) return;
    let stopped = false;
    let timer: number;
    async function update() {
      const current = (await backend.status()).info;
      if (stopped) return;
      if (current?.models) setInventory({ models: current.models, runtime: current.indic_runtime, revision: modelRevision });
      else timer = window.setTimeout(update, 3000);
    }
    void update();
    return () => { stopped = true; clearTimeout(timer); };
  }, [modelRevision, refreshing]);

  const jobs = combineTasks(tasks, remote).filter(t => active(t) && transferModel(t));
  const models = inventory.models;
  if (!models?.length) return null;
  const selected = models.find(m => m.id === selection) ?? models[0];
  const busy = jobs.some(t => transferModel(t) === selected.id);
  const indic = selected.id.startsWith('indic-');
  const latest = tasks.find(t => t.model === selected.id && !active(t));
  const manage = async (approved = false) => {
    const { id, downloaded } = selected;
    setSelection(id);
    if (!backend.manageModel || pending || busy || offline || !synced || refreshing) return;
    setMessage('');
    if (downloaded && !await confirmAction('Remove ' + modelName(id) + '?',
      'This deletes the model files from this PC. Your projects and captions will stay here.', 'Remove')) return;
    if (!downloaded && !approved && indic) {
      setAccess(id === 'indic-core' ? 'core' : 'flex');
      return;
    }
    setPending(id);
    try {
      const action = downloaded ? 'delete' : 'download';
      trackModel(await backend.manageModel(id, action), id, action);
    } catch (e) { setMessage((e as Error).message); }
    finally { setPending(''); }
  };
  return <div className="space-y-3 border-t border-line pt-4">
    <div className="flex items-center justify-between gap-2">
      <h2 className="font-semibold">Models</h2>
      <small className="text-mute">{models.filter(m => m.downloaded).length} installed</small>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <select aria-label="Manage model" className="min-w-0 flex-[1_1_200px]" value={selected.id}
        onChange={e => { setSelection(e.target.value); setMessage(''); }}>
        {models.map(m => <option key={m.id} value={m.id}>{modelName(m.id)}{m.downloaded ? ' · Installed' : ''}</option>)}
      </select>
      {!busy && (offline || !synced || refreshing ? <span role="status" className="text-mute">{offline ? 'Reconnecting…' : 'Checking…'}</span>
        : <Button disabled={!!pending || (!selected.downloaded && info.allow_model_download === false)}
          variant={selected.downloaded ? 'plain' : 'primary'} onClick={() => void manage()}>
          {pending === selected.id ? <Spinner /> : selected.downloaded ? 'Remove' : 'Download'}
        </Button>)}
    </div>
    <p className="text-sm text-mute">~{selected.download_mb} MB
      {selected.id === 'tiny' && ' · Tiny detects languages. Without it, choose a language manually.'}
      {indic && ' · Built with Indic-Transcribe from Bodhan AI / AI4Bharat.'}
      {indic && !selected.downloaded && ' Sign in with your Hugging Face account to request access.'}
      {indic && !inventory.runtime && ' The first Indic download installs a separate runtime.'}</p>
    {info.allow_model_download === false && <p className="text-mute">Downloads are disabled on this PC.</p>}
    {access && <IndicAccess profile={access} label="Continue download" onClose={() => setAccess(undefined)}
      onContinue={() => { setAccess(undefined); void manage(true); }} />}
    {!!jobs.length && <ul aria-label="Model activity">{jobs.map(t => <TaskRow key={t.id} task={t} />)}</ul>}
    {(error || message || (!busy && latest?.status === 'failed')) &&
      <p role="alert" className="text-bad">{error || message || latest?.stage}</p>}
  </div>;
}

function Updates({ status }: { status: SystemStatus | null }) {
  const [phase, setPhase] = useState<'idle' | 'checking' | 'installing' | 'manual'>('idle');
  const [message, setMessage] = useState('');
  const info = status?.info;
  const busy = phase === 'checking' || phase === 'installing';
  useEffect(() => {
    if (!info?.app_version || phase !== 'idle') return;
    const target = sessionStorage.getItem('substone.pendingUpdate');
    if (!target) return;
    sessionStorage.removeItem('substone.pendingUpdate');
    setMessage(target === info.app_version
      ? `Substone updated to version ${target}.`
      : 'The update didn’t finish. Check the launcher window and try again.');
  }, [info?.app_version]);
  async function check() {
    if (!backend.checkUpdate || busy) return;
    setPhase('checking');
    setMessage('Checking for a new version…');
    try {
      const result = await backend.checkUpdate();
      setPhase(result.state === 'current' ? 'idle' : result.state);
      if (result.state === 'installing') {
        sessionStorage.setItem('substone.pendingUpdate', result.latest);
        setMessage(`Installing version ${result.latest}. Keep this tab open while Substone restarts.`);
      } else if (result.state === 'manual') {
        setMessage(`Version ${result.latest} is available. Update your Git checkout or download the new version.`);
      } else setMessage('You’re up to date.');
    } catch (error) {
      setPhase('idle');
      setMessage(error instanceof Error && error.name !== 'TimeoutError'
        ? error.message : 'The check timed out. Try again in a moment.');
    }
  }
  return <div className="border-t border-line pt-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-base font-semibold">Updates {info?.app_version && <span className="text-sm font-normal text-mute">v{info.app_version}</span>}</h2>
      <Button variant="primary" disabled={!status?.connected || !backend.checkUpdate || busy} onClick={check}>
        {busy ? <Spinner /> : <RefreshCw size={15} />}
        {phase === 'checking' ? 'Checking…' : phase === 'installing' ? 'Installing…' : 'Check for updates'}
      </Button>
    </div>
    <p role="status" className="mt-2 text-mute">{message || (info?.automatic_updates
      ? 'If an update is available, Substone will install it and restart. Save your work in other tabs first.'
      : !status?.connected ? 'Open Substone with the Windows launcher to check for updates.'
      : 'Automatic installation is available for copies installed with npm.')}</p>
    {phase === 'manual' && <a href="https://substone.vercel.app/#install" target="_blank" rel="noreferrer" className="text-pick underline">Download Substone</a>}
  </div>;
}

export function Settings() {
  const { settings, setSettings } = useApp();
  const { dark, setDark } = useTheme();
  const status = useStatus();
  const info = status?.info;
  const hardware: [string, string][] = info?.processing_mode ? [
    ['Processing', info.processing_mode],
    ['GPU', info.gpu ? info.gpu.name : 'No NVIDIA GPU detected'],
    ...(info.gpu ? [['GPU memory', `${(info.gpu.vram_free_mb / 1024).toFixed(1)} GB free of ${(info.gpu.vram_total_mb / 1024).toFixed(1)} GB`] as [string, string]] : []),
    ...(info.recommended ? [['Recommended', `${info.recommended.model}, ${info.recommended.compute_type}`] as [string, string]] : []),
    ['Last transcription', info.last_run ? `${info.last_run.model} on ${info.last_run.device === 'cuda' ? 'GPU' : 'CPU'}, ${info.last_run.computeType}` : 'None yet'],
    ['FFmpeg', info.ffmpeg?.available ? info.ffmpeg.version ?? 'Found' : 'Not found'],
    ['WhisperX', info.alignment?.available ? 'Installed' : 'Not installed (optional)'],
  ] : [];
  return (
    <Shell>
      <div className="workspace-title"><div><div className="workspace-path"><a href="#/">Projects</a><span>/</span>Preferences</div><h1>Settings</h1></div></div>
      <div className="workspace-columns settings-layout">
        <section className="studio-card space-y-3">
          <div className="card-heading"><SlidersHorizontal /><h2>Editor</h2></div>
          <div className="appearance"><span>Appearance</span>
            <Segmented label="Appearance" value={dark ? 'dark' : 'light'} options={[{ id: 'light', text: 'Light' }, { id: 'dark', text: 'Dark' }]} onChange={value => setDark(value === 'dark')} />
          </div>
          <Toggle label="Autosave" value={settings.autosave} onChange={(autosave) => setSettings({ autosave })} />
          <Toggle label="Show safe area in preview" value={settings.showSafeMargins} onChange={(showSafeMargins) => setSettings({ showSafeMargins })} />
          <h2 className="border-t border-line pt-5 text-base font-semibold">New projects</h2>
          <p className="text-mute">These defaults apply to projects you create from now on.</p>
          <Select label="Language" value={settings.defaultLanguage} options={LANGUAGES} onChange={(defaultLanguage) => setSettings({ defaultLanguage })} />
          <Select label="Model" value={settings.defaultModel} options={[['auto', 'Automatic'], 'tiny', 'base', 'small', 'medium', 'large']} onChange={(defaultModel) => setSettings({ defaultModel })} />
          <Select label="Device" value={settings.defaultDevice} options={[['cuda', 'NVIDIA GPU (CUDA)'], ['cpu', 'CPU']]} onChange={(defaultDevice) => setSettings({ defaultDevice })} />
        </section>
        <section className="studio-card space-y-3">
          <div className="card-heading"><Cpu /><h2>System</h2>{!status && <Spinner />}</div>
          <p className="text-mute">{status?.message}</p>
          {!!hardware.length && <dl className="grid grid-cols-2 gap-x-4 gap-y-1" data-testid="hardware">{hardware.map(([k, v]) => <div key={k} className="contents"><dt className="text-mute">{k}</dt><dd>{v}</dd></div>)}</dl>}
          {info?.issues?.map((x) => <p key={x} className="text-cue">{x}</p>)}
          <p className="text-mute">{status?.configured
            ? 'Substone saves projects in this browser and in its local database. Fonts and presets stay in this browser.'
            : 'Projects, media copies, fonts and presets are stored in this browser on this computer. Clearing site data removes them.'}</p>
          <Updates status={status} />
          {info && <Models info={info} />}
        </section>
        <section className="studio-card keyboard-card">
          <div className="card-heading"><Keyboard /><h2>Keyboard shortcuts</h2></div>
          <dl className="mt-2 divide-y divide-line">{KEYS.map(([k, v]) => <div key={k} className="flex justify-between py-1.5"><dt><kbd className="rounded-md bg-raised px-1.5 py-0.5 font-sans">{k}</kbd></dt><dd className="text-mute">{v}</dd></div>)}</dl>
        </section>
      </div>
      <footer className="flex items-center justify-center gap-1 py-5 text-xs text-mute">
        Built by
        <a href="https://harshhhhal.vercel.app/" target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 font-semibold hover:text-pick hover:underline">
          harshhhhal <ArrowUpRight size={13} aria-hidden />
        </a>
      </footer>
    </Shell>
  );
}
