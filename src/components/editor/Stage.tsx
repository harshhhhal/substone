import { Eye, EyeOff } from 'lucide-react';
import { trackPointer } from './drag';
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { useEditor, styleOf } from '../../store/editor';
import { useApp, useAnimations, findAnimation } from '../../store/app';
import { activeCaptions } from '../../lib/captions';
import { clamp, shortTime, stamp } from '../../lib/util';
import { withAnimation, withTemplate, withWordAnimation } from '../../lib/apply';
import { TEMPLATES } from '../../lib/templates';
import { CaptionView } from '../CaptionRenderer';
import { Spinner } from '../Activity';
import { Button, Icon, IconButton } from '../ui';

/** The bar shown while a look is being previewed on the video. */
function AuditionBar() {
  const { audition, selected, selectedWords, edit, endAudition, project } = useEditor();
  const animations = useAnimations(project?.motionPresets);
  if (!audition || !project) return null;
  const tpl = audition.kind === 'template' ? TEMPLATES.find((t) => t.id === audition.id) : undefined;
  const anim = audition.kind === 'animation' ? findAnimation(animations, audition.id) : undefined;
  const one = selected.length ? selected : [audition.captionId];
  const apply = (ids: string[] | 'all') => {
    edit((d) => (tpl ? withTemplate(d, tpl, ids) : { captions: withAnimation(d.captions, audition.id, ids) }));
    endAudition();
  };
  return (
    <div role="toolbar" aria-label="Preview" className="audition flex shrink-0 flex-wrap items-center justify-center gap-1 border-t border-line bg-panel p-1.5">
      <span className="px-2 whitespace-nowrap"><span className="text-mute">Previewing </span><strong>{tpl?.name ?? anim?.name}</strong></span>
      {anim && selectedWords.length > 0 && <Button onClick={() => { edit((d) => ({ captions: withWordAnimation(d.captions, audition.id, selectedWords) })); endAudition(); }}>Selected words</Button>}
      <Button onClick={() => apply(one)}>{selected.length > 1 ? `${selected.length} captions` : 'This caption'}</Button>
      <Button variant="primary" onClick={() => apply('all')}>Apply to all</Button>
      <IconButton icon="close" label="Cancel preview" onClick={endAudition} />
    </div>
  );
}

export function Stage() {
  const project = useEditor((s) => s.project)!;
  const { mediaUrl, time, playing, seekId, selected, selectedWords, audition, seek, setPlaying, select, edit } = useEditor();
  const settings = useApp((s) => s.settings);
  const setSettings = useApp((s) => s.setSettings);
  const animations = useAnimations(project.motionPresets);
  const video = useRef<HTMLVideoElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [original, setOriginal] = useState(false);
  useEffect(() => { if (audition) setOriginal(false); }, [audition]);
  const [rate, setRate] = useState(1);
  const [waiting, setWaiting] = useState(!!mediaUrl);
  const [muted, setMuted] = useState(false);

  const compW = project.media?.width || 1920;
  const compH = project.media?.height || 1080;
  const scale = Math.min(box.w / compW, box.h / compH) || 0;
  const w = compW * scale, h = compH * scale;
  const k = (scale * Math.min(compW, compH)) / 1080;

  const shown = useMemo(() => {
    if (!audition) return project;
    const tpl = audition.kind === 'template' && TEMPLATES.find(t => t.id === audition.id);
    const ids = [audition.captionId];
    if (tpl) return { ...project, ...withTemplate(project, tpl, ids) };
    return { ...project, captions: selectedWords.length ? withWordAnimation(project.captions, audition.id, selectedWords) : withAnimation(project.captions, audition.id, ids) };
  }, [project, audition, selectedWords]);

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(area.current!);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const v = video.current;
    if (v && Math.abs(v.currentTime - useEditor.getState().time) > 0.01) v.currentTime = useEditor.getState().time;
  }, [seekId, mediaUrl]);

  // The video element is the clock when there is media; otherwise a virtual clock runs.
  useEffect(() => {
    const v = video.current;
    if (!playing) { v?.pause(); return; }
    if (v) { v.playbackRate = rate; v.play().catch(() => setPlaying(false)); }
    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const s = useEditor.getState();
      if (!s.project || !s.playing) return;
      const next = v ? (v.seeking ? s.time : v.currentTime) : s.time + ((now - last) / 1000) * rate;
      last = now;
      const a = s.audition;
      if (a && (next >= a.to || v?.ended)) {
        if (v) { v.currentTime = a.from; void v.play().catch(() => undefined); }
        useEditor.setState({ time: a.from });
      } else if (next >= s.project.duration || v?.ended) return useEditor.setState({ time: s.project.duration, playing: false });
      else useEditor.setState({ time: next });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, rate, mediaUrl, setPlaying]);

  const drag = (id: string) => (e: PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (useEditor.getState().audition || e.button !== 0 || !w || !h) return;
    if (!selected.includes(id)) select([id]);
    const targets = selected.includes(id) ? selected : [id];
    const c = project.captions.find((x) => x.id === id)!;
    const s = styleOf(project.styles, c);
    const from = { x: e.clientX, y: e.clientY };
    const key = `drag:${id}:${Date.now()}`;
    const move = (m: globalThis.PointerEvent) => {
      if (Math.hypot(m.clientX - from.x, m.clientY - from.y) < 3) return;
      const x = Math.round(clamp(s.x + ((m.clientX - from.x) / w) * 100, 0, 100) * 10) / 10;
      const y = Math.round(clamp(s.y + ((m.clientY - from.y) / h) * 100, 0, 100) * 10) / 10;
      edit((d) => useEditor.getState().selectionOnly || c.styleOverride?.x !== undefined || c.styleOverride?.y !== undefined
        ? { captions: d.captions.map((q) => (targets.includes(q.id) ? { ...q, styleOverride: { ...q.styleOverride, x, y } } : q)) }
        : { styles: d.styles.map((q) => (q.id === c.styleId ? { ...q, x, y } : q)) }, key);
    };
    trackPointer(e.pointerId, move);
  };

  const visible = activeCaptions(shown.captions, time);
  const margin = styleOf(shown.styles, visible[0]).safeMargin;
  const audioOnly = project.media && !project.media.width;
  const frame = 1 / (project.media?.fps || 30);

  return (
    <div ref={root} className="stage flex min-h-0 flex-1 flex-col">
      <div className="stage-bed relative min-h-0 flex-1">
        {original && <button className="original-label" onClick={() => setOriginal(false)}>Original · Show captions</button>}
        <div ref={area} className="absolute inset-4 flex items-center justify-center">
          <div data-testid="frame" className="absolute overflow-hidden rounded-lg bg-black shadow-2xl" style={{ width: w, height: h }} onPointerDown={() => select([])}>
            {mediaUrl && <video ref={video} src={mediaUrl} muted={muted} playsInline preload="auto" className={`h-full w-full object-contain ${audioOnly ? 'invisible' : ''}`} onWaiting={() => setWaiting(true)} onCanPlay={() => setWaiting(false)} onError={() => setWaiting(false)} onLoadedMetadata={(e) => { e.currentTarget.currentTime = useEditor.getState().time; }} />}
            {mediaUrl && waiting && <span className="preview-loading z-10" role="status"><Spinner />Loading media</span>}
            {(!mediaUrl || audioOnly) && <div className="checker absolute inset-0 flex items-start justify-center p-3 text-[11px] text-mute">{audioOnly ? 'Audio only' : 'No video'}</div>}
            {!original && settings.showSafeMargins && <div className="pointer-events-none absolute border border-dashed border-pick/50" style={{ inset: `${margin}%` }} />}
            {!original && visible.map((c) => (
              <CaptionView key={`${c.id}:${c.styleId}:${c.animationId}`} caption={c} cueIndex={shown.captions.indexOf(c)} style={styleOf(shown.styles, c)} animations={animations} time={time} k={k} maxChars={shown.grouping.maxChars} selected={selected.includes(c.id) && !playing} onPointerDown={drag(c.id)} />
            ))}
          </div>
        </div>
      </div>
      <AuditionBar />
      <div className="transport">
        <span className="truncate whitespace-nowrap"><span className="font-medium" data-testid="timecode" title={stamp(time)}>{stamp(time).slice(3, 11)}</span><span className="text-mute"> / {shortTime(project.duration)}</span></span>
        <div className="flex items-center gap-1">
          <IconButton icon="back" label="Previous frame" onClick={() => seek(time - frame)} />
          <button type="button" aria-label={playing ? 'Pause' : 'Play'} title={playing ? 'Pause (Space)' : 'Play (Space)'} onClick={() => setPlaying(!playing)} className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-ground"><Icon name={playing ? 'pause' : 'play'} size={15} /></button>
          <IconButton icon="next" label="Next frame" onClick={() => seek(time + frame)} />
        </div>
        <div className="view-tools flex items-center justify-end">
          {mediaUrl && !audioOnly && !audition && <button type="button" aria-pressed={original}
            className="show-source" aria-label="Show original video" title={original ? 'Show project captions' : 'Show original video without project captions'}
            onClick={() => setOriginal(!original)}>{original ? <EyeOff size={16} /> : <Eye size={16} />}</button>}
          <select aria-label="Playback speed" className="w-14 !bg-transparent !px-1 text-mute" value={rate} onChange={(e) => setRate(Number(e.target.value))}>{[0.25, 0.5, 1, 1.5, 2].map((r) => <option key={r} value={r}>{r}×</option>)}</select>
          {mediaUrl && <IconButton icon={muted ? 'muted' : 'sound'} label={muted ? 'Unmute' : 'Mute'} onClick={() => setMuted(!muted)} />}
          <IconButton icon="safe" label="Safe area" aria-pressed={settings.showSafeMargins} onClick={() => setSettings({ showSafeMargins: !settings.showSafeMargins })} />
          <IconButton icon="full" label="Fullscreen" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : root.current?.requestFullscreen())} />
        </div>
      </div>
    </div>
  );
}
