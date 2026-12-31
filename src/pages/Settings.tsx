import { useTheme } from '../components/ThemeButton';
import { Cpu, Keyboard, SlidersHorizontal } from 'lucide-react';
import { Spinner } from '../components/Activity';
import { useApp } from '../store/app';
import { LANGUAGES } from '../lib/styles';
import { Segmented, Select, Toggle } from '../components/ui';
import { Shell, useStatus } from '../components/Shell';

const KEYS = [['Space', 'Play or pause'], ['Left / Right', 'Move 1 second (Shift: 5 seconds)'], ['Home / End', 'Start or end'], ['Ctrl+Z', 'Undo'], ['Ctrl+Y or Ctrl+Shift+Z', 'Redo'], ['Ctrl+S', 'Save'], ['Delete', 'Delete selected captions'], ['Esc', 'Clear selection']];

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
        </section>
        <section className="studio-card keyboard-card">
          <div className="card-heading"><Keyboard /><h2>Keyboard shortcuts</h2></div>
          <dl className="mt-2 divide-y divide-line">{KEYS.map(([k, v]) => <div key={k} className="flex justify-between py-1.5"><dt><kbd className="rounded-md bg-raised px-1.5 py-0.5 font-sans">{k}</kbd></dt><dd className="text-mute">{v}</dd></div>)}</dl>
        </section>
      </div>
    </Shell>
  );
}
