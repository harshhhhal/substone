import { confirmAction } from '../components/Prompt';
import { useRef, useState } from 'react';
import type { TranscriptionSettings } from '../types';
import { useEditor } from '../store/editor';
import { useApp, mediaKey } from '../store/app';
import { transcribe } from '../services/transcription';
import { IndicAccess } from '../components/IndicAccess';
import type { IndicProfile } from '../services/api';
import { active, combineTasks, taskProgress, useActivity } from '../store/activity';
import { MediaPreview } from '../components/MediaPreview';
import { Spinner } from '../components/Activity';
import { ArrowRight, AudioLines, Cpu, Film, Upload } from 'lucide-react';
import { db } from '../lib/db';
import { isMediaFile } from '../lib/media';
import { loadMedia } from '../services/media';
import { LANGUAGES } from '../lib/styles';
import { stamp } from '../lib/util';
import { Button, Disclosure, Select, Toggle } from '../components/ui';
import { Shell, useStatus } from '../components/Shell';

/** Approximate GPU memory for Faster-Whisper with int8_float16. */
const VRAM = { tiny: 'under 1 GB', base: 'about 1 GB', small: 'about 1.5 GB', medium: 'about 2.5 GB', large: 'about 3.5 GB' };

export function Setup() {
  const project = useEditor((s) => s.project)!;
  const { mediaBlob, patch, edit, save } = useEditor();
  const notify = useApp((s) => s.notify);
  const status = useStatus();
  const { tasks, remote } = useActivity();
  const transcripts = combineTasks(tasks, remote).filter(t => t.kind === 'transcription' && t.projectId === project.id);
  const task = transcripts.find(active) ?? transcripts[0];
  const progress = task && active(task) ? taskProgress(task) : null;
  const [busy, setBusy] = useState(false);
  const [access, setAccess] = useState<IndicProfile>();
  const picker = useRef<HTMLInputElement>(null);
  const t = project.transcription;
  const engine = t.engine ?? 'whisper';
  const indic = engine === 'core' || engine === 'flex';
  const m = project.media;
  const set = (p: Partial<TranscriptionSettings>) => patch({ transcription: { ...t, ...p } });

  const replaceMedia = async (f: File) => {
    if (!isMediaFile(f)) return notify(`${f.name} isn't a video or audio file.`);
    setBusy(true);
    try {
      const { info: media, blob } = await loadMedia(f);
      await db.put('blobs', mediaKey(project.id), blob);
      const old = useEditor.getState().mediaUrl;
      if (old) URL.revokeObjectURL(old);
      useEditor.setState({ mediaBlob: blob, mediaUrl: URL.createObjectURL(blob), time: 0 });
      patch({ media, duration: media.duration || 30 });
      await save();
    } catch (e) { notify((e as Error).message); }
    finally { setBusy(false); }
  };

  const start = async () => {
    if (project.captions.some(c => c.edited) && !await confirmAction('Replace captions?', 'This will replace your captions, including manual corrections.', 'Replace')) return;
    if (indic && status?.configured && !status.info?.models?.some(m => m.id === 'indic-' + engine && m.downloaded)) {
      setAccess(engine);
      return;
    }
    void transcribe(project, mediaBlob);
  };

  const info: [string, string][] = m ? [
    ['Length', stamp(m.duration).slice(m.duration >= 3600 ? 0 : 3, 8)], ['Resolution', m.width ? `${m.width} × ${m.height}` : 'Audio only'],
    ['Frame rate', m.fps ? `${m.fps} fps` : 'Not detected'], ['Audio', m.hasAudio === null ? 'Not checked' : m.hasAudio ? 'Found' : 'Not found'],
  ] : [];

  const backendInfo = status?.info;
  const useGpu = !!backendInfo?.name && t.device !== 'cpu';
  const recommended = backendInfo?.recommended?.model;
  const models: [TranscriptionSettings['model'], string][] = [
    ['auto', recommended ? `Automatic (${recommended})` : 'Automatic (recommended)'],
    ...(Object.keys(VRAM) as (keyof typeof VRAM)[]).map((k): [TranscriptionSettings['model'], string] => [k, `${k[0].toUpperCase()}${k.slice(1)} (${VRAM[k]} VRAM)`]),
  ];

  return (
    <Shell>
      <div className="workspace-title export-title">
        <div><div className="workspace-path"><a href="#/">Projects</a><span>/</span><span className="truncate" title={project.name}>{project.name}</span></div>
          <h1>Set up captions</h1></div>
        <Button disabled={busy} onClick={() => { location.hash = '#/editor/' + project.id; }}>Go to editor <ArrowRight size={15} /></Button>
      </div>
      <div className="workspace-columns setup-layout">
        <section className="studio-card source-card">
          <div className="card-heading"><Film /><h2>Your clip</h2>
            <Button disabled={busy || !!progress} onClick={() => picker.current!.click()}>{busy ? <Spinner /> : <Upload size={14} />}{busy ? 'Reading file…' : m ? 'Replace media' : 'Import video or audio'}</Button>
          </div>
          <MediaPreview key={project.media?.name + String(mediaBlob?.size)} project={project} />
          {m ? <>
            <p className="mt-4 truncate font-medium" title={m.name}>{m.name}</p>
            <dl className="source-specs">{info.map(([k,v]) => <div key={k}><dt>{k}</dt><dd data-testid={'meta-' + k}>{v}</dd></div>)}</dl>
            {m.hasAudio === false && <p className="mt-3 text-bad">No readable audio track. Transcription needs audio.</p>}
          </> : <p className="mt-4 text-mute">Import a video or audio file, or open the editor to write captions or import subtitles.</p>}
          <input ref={picker} type="file" accept="video/*,audio/*,.mkv" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void replaceMedia(f); }} />
        </section>

        <section className="studio-card options-card">
          <div className="card-heading"><AudioLines /><h2>Transcription</h2></div>
          <p className="mb-4 text-mute">Choose the language or let Substone detect it. Automatic picks a speech model for your PC.</p>
          <fieldset disabled={!!progress || busy} className="space-y-3">
            <Select label="Engine" value={engine} options={[['whisper', 'Faster-Whisper'], ['auto', 'Auto (experimental)'], ['core', 'Indic-Transcribe Core'], ['flex', 'Indic-Transcribe Flex']]} onChange={v => set({ engine: v })} />
            {engine === 'auto' && <p className="text-mute">Indian languages use Core, or Flex for mixed and romanized output. English and other languages use Whisper.</p>}
            {indic && !backendInfo?.models?.some(m => m.id === 'indic-' + engine && m.downloaded) &&
              <p className="text-mute">First use checks your Hugging Face access and downloads about 4.9 GB{!backendInfo?.indic_runtime && ' plus the Indic runtime'}. After that, you can transcribe offline.</p>}
            {(engine === 'flex' || engine === 'auto') && <Select label="Indic output" value={t.mode ?? 'native'} options={[['native', 'Native'], ['mixed', 'Mixed script'], ['romanized', 'Romanized only']]} onChange={mode => set({ mode })} />}
            {engine !== 'whisper' && t.mode === 'romanized' && engine !== 'core' && <p className="text-cue">For reversible script switching, start with native or mixed text.</p>}
            <Select label="Language" value={t.language} options={LANGUAGES} onChange={(v) => set({ language: v })} />
            {!indic && <Select label="Model" value={t.model} options={models} onChange={(v) => set({ model: v })} />}
            {!status && <div className="engine-note"><Spinner />Getting ready to listen</div>}
            {backendInfo?.processing_mode && <div className="engine-note" data-testid="run-on">
              <Cpu size={18} /><div><strong>{useGpu ? backendInfo.name : 'CPU processing'}</strong>
              <p>The first time you use a model, Substone downloads it to your PC.</p></div></div>}
 <div className="-mx-4"><Disclosure title="Advanced">
            <Select label="Device" value={t.device} options={[['cuda', 'NVIDIA GPU (CUDA)'], ['cpu', 'CPU']]} onChange={(v) => set({ device: v, computeType: v === 'cpu' ? 'int8' : 'int8_float16' })} />
            {!indic && <>
            <Select label="Compute type" value={t.computeType} options={t.device === 'cpu' ? ['int8'] : ['float16', 'int8_float16', 'int8']} onChange={(v) => set({ computeType: v })} />
            <Toggle label="Skip silent parts" value={t.vadFilter} onChange={(v) => set({ vadFilter: v })} />
            <Toggle label="Identify speakers" value={t.diarization} onChange={(v) => set({ diarization: v })} />
            {backendInfo?.alignment?.available && <Toggle label="Refine word timing (WhisperX)" value={!!t.align} onChange={(v) => set({ align: v })} />}
            <label className="block text-mute">Custom vocabulary<textarea className="mt-1 w-full text-ink" rows={3} value={t.initialPrompt} onChange={(e) => set({ initialPrompt: e.target.value })} placeholder="Names and terms the model should spell correctly" /></label>
            </>}
            </Disclosure></div>
          </fieldset>
          {status && !status.configured && <p className="my-3 text-cue">Demo mode uses sample captions instead of your audio.</p>}
          {status?.configured && !status.connected && <p className="my-3 text-cue">{status.message}</p>}
          {task?.status === 'failed' && <p role="alert" className="my-3 text-bad">{task.stage}</p>}
          {engine === 'auto' && task?.status === 'failed' && /access required for indic-(core|flex)/.test(task.stage) &&
            <Button onClick={() => setAccess(task.stage.includes('indic-core') ? 'core' : 'flex')}>Check Hugging Face access</Button>}
          {access && <IndicAccess profile={access} confirmReady={engine === 'auto'} label="Download and transcribe" onClose={() => setAccess(undefined)}
            onContinue={() => {
              setAccess(undefined);
              if (engine === 'auto') start();
              else void transcribe(project, mediaBlob);
            }} />}
          {progress ? (
            <div className="task-inline" role="status">
              <div className="flex items-center gap-2"><Spinner />{progress.download ? 'Downloading model' : progress.stage}
                <span className="ml-auto">{progress.percent > 0 && progress.percent + '%'}</span></div>
              {progress.download && <p>{progress.stage}</p>}
              <progress aria-label="Transcription progress" max={100} value={progress.percent || undefined} />
              <div className="flex items-center justify-between gap-2"><p>You can switch pages. Keep this tab open.</p><Button onClick={task?.cancel}>Cancel</Button></div>
            </div>
          ) : <Button className="studio-primary" variant="primary" disabled={busy || !status || (status.configured && (!status.connected || !m || m.hasAudio === false))} onClick={start}>
            {busy || !status ? <Spinner /> : <AudioLines size={17} />}{!status ? 'Getting ready…' : status.configured ? 'Transcribe' : 'Run sample transcription'}
          </Button>}
        </section>
      </div>
    </Shell>
  );
}
