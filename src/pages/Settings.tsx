import { useTheme } from '../components/ThemeButton';
import { useEffect, useState } from 'react';
import { ArrowUpRight, Cpu, Keyboard, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { backend, type IndicProfile, type SystemStatus } from '../services/api';
import { IndicAccess } from '../components/IndicAccess';
import { Spinner } from '../components/Activity';
import { useApp } from '../store/app';
import { LANGUAGES } from '../lib/styles';
import { Button, Segmented, Select, Toggle } from '../components/ui';
import { Shell, useStatus } from '../components/Shell';

const KEYS = [['Space', 'Play or pause'], ['Left / Right', 'Move 1 second (Shift: 5 seconds)'], ['Home / End', 'Start or end'], ['Ctrl+Z', 'Undo'], ['Ctrl+Y or Ctrl+Shift+Z', 'Redo'], ['Ctrl+S', 'Save'], ['Delete', 'Delete selected captions'], ['Esc', 'Clear selection']];

function Models({ info }: { info: NonNullable<SystemStatus['info']> }) {
  const [models, setModels] = useState(info.models);
  const [access, setAccess] = useState<IndicProfile>();
  const [job, setJob] = useState<AbortController>();
  const [message, setMessage] = useState('');
  useEffect(() => setModels(info.models), [info.models]);
  const manage = async (id: string, installed: boolean, approved = false) => {
    if (!backend.manageModel || job || (installed && !confirm(`Remove ${id} from this PC?`))) return;
    if (!installed && !approved && (id === 'indic-core' || id === 'indic-flex')) {
      setMessage('');
      setAccess(id === 'indic-core' ? 'core' : 'flex');
      return;
    }
    const controller = new AbortController();
    setJob(controller);
    setMessage('Starting…');
    try {
      await backend.manageModel(id, installed ? 'delete' : 'download', p => setMessage(p.stage), controller.signal);
      setModels((await backend.status()).info?.models);
      setMessage(installed ? 'Removed ' + id : id + ' is ready.');
    } catch (e) { setMessage((e as Error).message); }
    finally { setJob(undefined); }
  };
  if (!models) return null;
  return <div className="space-y-2 border-t border-line pt-4">
    <h2 className="font-semibold">Models</h2>
    <p className="text-mute">Tiny detects languages. Choose a language manually if Tiny is unavailable.</p>
    <p className="text-mute">Built with Indic-Transcribe Core and Flex from Bodhan AI / AI4Bharat. Choose Download to sign in with your own Hugging Face account and request access.
      {!info.indic_runtime && ' The first Indic download installs a separate runtime.'}</p>
    {info.allow_model_download === false && <p className="text-cue">Downloads are disabled on this PC.</p>}
    {access && <IndicAccess profile={access} label="Continue download" onClose={() => setAccess(undefined)}
      onContinue={() => { setAccess(undefined); void manage('indic-' + access, false, true); }} />}
    {models.map(m => <div key={m.id} className="flex items-center justify-between gap-2">
      <span>{m.id === 'indic-core' ? 'Indic-Transcribe Core' : m.id === 'indic-flex' ? 'Indic-Transcribe Flex' : m.id} <small className="text-mute">~{m.download_mb} MB</small></span>
      <Button disabled={!!job || (!m.downloaded && info.allow_model_download === false)} variant="quiet" onClick={() => manage(m.id, m.downloaded)}>{m.downloaded ? 'Remove' : 'Download'}</Button>
    </div>)}
    {message && <p role="status" className="text-mute">{message}</p>}
    {job && <Button onClick={() => job.abort()}>Cancel</Button>}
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
