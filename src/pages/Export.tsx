import { MediaPreview } from '../components/MediaPreview';
import { Spinner } from '../components/Activity';
import { ArrowLeft, CircleCheck, Download, FileVideo, History, ListPlus, MonitorPlay } from 'lucide-react';
import { useState } from 'react';
import type { ExportRecord, ExportSettings } from '../types';
import { useEditor } from '../store/editor';
import { useApp, DEFAULT_EXPORT, useAnimations } from '../store/app';
import { toASS, toSRT, toVTT } from '../lib/formats';
import { download, safeFileName, uid } from '../lib/util';
import { enqueue, cancel } from '../services/queue';
import { Button, Disclosure, Num, Segmented, Select, Slider, Toggle } from '../components/ui';
import { Shell, useStatus } from '../components/Shell';

export function Export() {
  const project = useEditor((s) => s.project)!;
  const [original, setOriginal] = useState(false);
  const [files, setFiles] = useState(false);
  const [o, setO] = useState<ExportSettings>(DEFAULT_EXPORT);
  const notify = useApp((s) => s.notify);
  const animations = useAnimations(project.motionPresets);
  const status = useStatus();
  const set = (p: Partial<ExportSettings>) => setO({ ...o, ...p });
  const w = project.media?.width || 1920, h = project.media?.height || 1080;

  const formats: ExportSettings['format'][] = o.kind === 'overlay' ? ['MOV', 'WebM'] : ['MP4', 'MOV', 'WebM'];
  const codecsFor = (f: string, kind: string): ExportSettings['codec'][] => kind === 'overlay' ? (f === 'WebM' ? ['VP9'] : ['ProRes 4444']) : f === 'WebM' ? ['VP9'] : ['H.264', 'H.265'];

  const subtitles = (ext: 'srt' | 'vtt' | 'ass' | 'ssa') => {
    if (!project.captions.length) return notify('There are no captions to export.');
    const caps = project.captions;
    const n = project.grouping.maxChars;
    const body = ext === 'srt' ? toSRT(caps, n) : ext === 'vtt' ? toVTT(caps, n) : toASS(caps, project.styles, w, h, ext === 'ass');
    download(`${safeFileName(project.name)}.${ext}`, body);
    record({ id: uid('exp'), createdAt: Date.now(), label: `${ext.toUpperCase()} subtitles`, status: 'completed', progress: 100 });
  };
  const record = (r: ExportRecord) => useEditor.getState().patch({ exports: [r, ...useEditor.getState().project!.exports].slice(0, 50) });

  const draw = o.kind === 'overlay' || o.burnIn;
  const source = original && draw && !files;
  const preview: ExportSettings = files || source ? { ...o, kind: 'video', resolution: 'Original', burnIn: false } : o;
  const dimensions = o.resolution === 'Original' ? `${w} × ${h}`
    : o.resolution === 'Custom' ? `${o.customWidth} × ${o.customHeight}` : o.resolution;
  const renderer = status?.info?.rendering;
  // An already running server retains the old status message while Windows
  // starts a fresh process with the installed renderer for every export.
  const legacyStatus = renderer?.reason.startsWith('Video rendering is not built yet');
  const unavailable = status?.info?.ffmpeg?.available === false ? 'Install FFmpeg and restart the backend.'
    : draw && renderer && !renderer.available && !legacyStatus ? renderer.reason : '';
  const render = () => {
    if (draw && !project.captions.length) return notify('There are no captions to render.');
    const id = uid('exp');
    const size = o.resolution === 'Custom' ? `${o.customWidth} × ${o.customHeight}` : o.resolution;
    const used = new Set(project.captions.flatMap((c) => [c.animationId, ...c.words.map((x) => x.animationId)]));
    const job = { project: { ...project, exports: [] }, settings: o, animations: animations.filter((a) => used.has(a.id)) };
    const label = `${o.kind === 'overlay' ? 'Transparent overlay' : o.burnIn ? 'Video with captions' : 'Video'}: ${o.format}, ${o.codec}, ${size}`;
    record({ id, createdAt: Date.now(), label, status: 'queued', progress: 0, job });
    enqueue(id, project, o, job.animations);
  };

  return (
    <Shell>
      <div className="workspace-title export-title">
        <div><div className="workspace-path"><a href="#/">Projects</a><span>/</span><span className="truncate" title={project.name}>{project.name}</span></div>
          <h1>Export</h1></div>
        <a href={'#/editor/' + project.id} className="workspace-back"><ArrowLeft size={15} />Back to editor</a>
      </div>
      <div className="export-layout">
        <section className="export-preview">
          <div className="card-heading"><MonitorPlay /><h2>Preview</h2>
            {draw && !files && !!project.media?.width && <button type="button" className="compare-source"
              aria-label="Show original video" aria-pressed={original} onClick={() => setOriginal(!original)}>
              {original ? 'Show output' : 'View original'}
            </button>}
            <span className="studio-count">{project.captions.length} captions</span>
          </div>
          <MediaPreview project={project} output={preview} subtitles={files} />
          <div className="preview-specs">
            <span>{files ? 'Plain text preview' : source ? 'Original clip' : o.kind === 'overlay' ? 'Transparent background' : o.burnIn ? 'With captions' : 'Without captions'}</span>
            <span>{files || source ? project.media?.name : o.format + ' · ' + dimensions}</span>
          </div>
        </section>
        <div className="export-actions">
          <section className="studio-card options-card">
            <div className="card-heading"><FileVideo /><h2>Export settings</h2></div>
            <Segmented label="Output" value={files ? 'files' : o.kind}
              options={[{ id: 'video', text: 'Video' }, { id: 'overlay', text: 'Overlay', title: 'Transparent overlay' }, { id: 'files', text: 'Subtitles' }]}
              onChange={(kind) => {
                setOriginal(false);
                setFiles(kind === 'files');
                if (kind === 'files' || kind === o.kind) return;
                const format = kind === 'overlay' ? 'MOV' : 'MP4';
                set({ kind, format, codec: codecsFor(format, kind)[0] });
              }} />
            {files ? <div className="output-fields space-y-3" key="files">
              <p className="text-mute">{project.captions.length ? 'Download the words and timing as a separate file. Your video stays unchanged.' : 'Add captions in the editor to download a subtitle file.'}</p>
              <div className="subtitle-downloads">{(['srt', 'vtt', 'ass', 'ssa'] as const).map(x =>
                <button key={x} disabled={!project.captions.length} aria-label={'Download ' + x.toUpperCase()} onClick={() => subtitles(x)}>
                  <strong>{x.toUpperCase()}</strong><span>{{ srt: 'Plain text', vtt: 'Web video', ass: 'Styled', ssa: 'Legacy' }[x]}</span>
                  <Download size={16} />
                </button>)}</div>
              <p className="mt-3 text-xs text-mute">Choose SRT for simple subtitles or VTT for web video. ASS and SSA keep the styling. Export a video to keep the animations.</p>
            </div> : <div className="output-fields space-y-3" key={o.kind}>
              <p className="text-mute">{o.kind === 'overlay' ? 'Save the captions on a transparent background to layer over footage in another editor.' : o.burnIn ? 'Your captions will be part of the video. Viewers won’t need a separate subtitle file.' : 'Captions are off for this video. Choose Subtitles to download them separately.'}</p>
              <Select label="Format" value={o.format} options={formats} onChange={(format) => set({ format, codec: codecsFor(format, o.kind)[0] })} />
              <Select label="Resolution" value={o.resolution} options={[['Original', `Original (${w} × ${h})`], '720p', '1080p', '4K', 'Custom']} onChange={(resolution) => { setOriginal(false); set({ resolution }); }} />
              {o.resolution === 'Custom' && <div className="flex justify-end gap-2"><Num label="Width" value={o.customWidth} min={16} max={7680} step={2} onChange={(v) => set({ customWidth: Math.round(v / 2) * 2 })} />×<Num label="Height" value={o.customHeight} min={16} max={4320} step={2} onChange={(v) => set({ customHeight: Math.round(v / 2) * 2 })} /></div>}
              <div className="-mx-4"><Disclosure title="Advanced">
                <Select label="Codec" value={o.codec} options={codecsFor(o.format, o.kind)} onChange={(codec) => set({ codec })} />
                <Select label="Frame rate" value={o.frameRate} options={[['Original', project.media?.fps ? `Original (${project.media.fps})` : 'Original'], '24', '25', '30', '50', '60']} onChange={(frameRate) => set({ frameRate })} />
                <Slider label="Quality (CRF)" value={o.quality} min={14} max={32} onChange={(quality) => set({ quality })} />
                <p className="text-mute">Lower numbers look better and make larger files.</p>
              </Disclosure></div>
              {o.kind === 'video' && <Toggle label="Include captions in the video" value={o.burnIn} onChange={(burnIn) => { setOriginal(false); set({ burnIn }); }} />}
              {status && !status.configured && <p className="text-cue">Demo mode shows the export steps without creating a video. You can still download subtitles.</p>}
              {unavailable && <p className="text-cue" data-testid="no-render">{unavailable}</p>}
              {status?.configured && !status.connected && <p className="text-cue">{status.message}</p>}
              <Button className="studio-primary" variant="primary" disabled={!status || (status.configured && !status.connected) || !!unavailable} onClick={render}>
                {!status ? <Spinner /> : <ListPlus size={18} />}Add to render queue
              </Button>
            </div>}
          </section>
          <section className="studio-card history-card">
            <div className="card-heading"><History /><h2>Queue and history</h2><span className="studio-count">{project.exports.length}</span></div>
            {!project.exports.length && <p className="history-empty">Your exports will appear here.</p>}
            <ul aria-label="Export history" className="export-list divide-y divide-line">
              {project.exports.map((r) => (
                <li key={r.id} data-testid="export-record" data-state={r.status}>
                  <div className="flex justify-between gap-3"><span>{r.label}</span><span className="export-state">{r.status === 'completed' ? <CircleCheck size={13} /> : (r.status === 'rendering' || r.status === 'queued') && <Spinner size={13} />}{{ queued: 'Queued', rendering: `${r.progress}%`, completed: 'Done', simulated: 'Simulated', failed: 'Failed', cancelled: 'Cancelled' }[r.status]}</span></div>
                  {r.error && <p className="mt-1 break-words text-bad">{r.error}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-mute">
                    <span className="flex-1">{new Date(r.createdAt).toLocaleString()}</span>
                    {r.status === 'rendering' && <progress className="h-1.5 w-32 accent-[#ffd84d]" max={100} value={r.progress} />}
                    {(r.status === 'rendering' || r.status === 'queued') && <Button variant="quiet" onClick={() => cancel(r.id)}>Cancel</Button>}
                    {r.url && <a className="inline-flex items-center gap-1.5 text-pick" href={r.url} download><Download size={14} />Download video</a>}
                    {!!r.job && <Button variant="quiet" onClick={() => download(`${safeFileName(project.name)}-render-job.json`, JSON.stringify(r.job, null, 2), 'application/json')}>Job JSON</Button>}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </Shell>
  );
}
