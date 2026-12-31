import { useEffect, useRef, useState, type PointerEvent as RPointer } from 'react';
import { useEditor } from '../../store/editor';
import { captionText, moveCaption, resizeCaption } from '../../lib/captions';
import { clamp, shortTime } from '../../lib/util';
import { Spinner } from '../Activity';
import { Button, Icon } from '../ui';

/** Frames sampled from the video, drawn along the media track. */
function useFilmstrip(url: string | null, duration: number) {
  const [frames, setFrames] = useState<string[] | null>([]);
  useEffect(() => {
    setFrames(url && duration ? null : []);
    if (!url || !duration) return;
    let stop = false;
    const v = document.createElement('video');
    v.muted = true; v.preload = 'auto'; v.src = url;
    const canvas = document.createElement('canvas');
    const count = 24;
    void (async () => {
      const wait = (ev: string) => new Promise<void>((res) => { v.addEventListener(ev, () => res(), { once: true }); setTimeout(res, 3000); });
      await wait('loadeddata');
      if (stop) return;
      if (!v.videoWidth) { setFrames([]); return; }
      canvas.height = 64; canvas.width = Math.round((64 * v.videoWidth) / v.videoHeight);
      const out: string[] = [];
      for (let i = 0; i < count && !stop; i++) {
        v.currentTime = ((i + 0.5) / count) * duration;
        await wait('seeked');
        if (stop) return;
        canvas.getContext('2d')!.drawImage(v, 0, 0, canvas.width, canvas.height);
        out.push(canvas.toDataURL('image/jpeg', 0.6));
      }
      if (!stop) setFrames(out);
    })().catch(() => { if (!stop) setFrames([]); });
    return () => { stop = true; v.removeAttribute('src'); };
  }, [url, duration]);
  return frames;
}

const LABEL = 16;

export function Timeline() {
  const project = useEditor((s) => s.project)!;
  const { time, playing, selected, seek, select, edit, mediaUrl } = useEditor();
  const [collapsed, setCollapsed] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [manualZoom, setZoom] = useState<number | null>(null);
  const [view, setView] = useState({ left: 0, width: 800 });
  const { duration } = project;
  // Fit short clips automatically without crushing long projects into tiny blocks.
  const fitZoom = clamp((view.width - LABEL * 2) / Math.max(duration, 0.1), 4, 240);
  const zoom = manualZoom ?? Math.max(36, fitZoom);
  const width = Math.max(1, duration * zoom);
  const frames = useFilmstrip(mediaUrl, project.media?.width ? project.media.duration : 0);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const update = () => setView({ left: el.scrollLeft, width: el.clientWidth });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    el.addEventListener('scroll', update, { passive: true });
    update();
    return () => { ro.disconnect(); el.removeEventListener('scroll', update); };
  }, [collapsed]);

  // Keep the playhead on screen.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const x = time * zoom;
    const room = el.clientWidth - LABEL;
    if (x < el.scrollLeft || x > el.scrollLeft + room - 20) el.scrollLeft = Math.max(0, x - (playing ? 40 : room / 2));
  }, [time, zoom, playing]);

  const from = view.left / zoom;
  const to = (view.left + view.width) / zoom;
  const wave = project.media?.waveform ?? [];

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const w = Math.max(1, Math.min(view.width, Math.ceil(duration * zoom)));
    c.width = w; c.height = 34;
    const g = c.getContext('2d')!;
    if (!wave.length) return;
    g.fillStyle = '#bba9ffcc';
    for (let x = 0; x < w; x += 2) {
      const t = (Math.max(0, view.left - LABEL) + x) / zoom;
      if (t > duration) break;
      const v = wave.length ? wave[Math.min(wave.length - 1, Math.floor((t / duration) * wave.length))] : 0;
      const h = Math.max(1, v * 30);
      g.fillRect(x, 17 - h / 2, 1.25, h);
    }
  }, [wave, view, zoom, duration, collapsed]);

  const step = [0.5, 1, 2, 5, 10, 30, 60, 120, 300, 600].find((s) => s * zoom >= 70) ?? 900;
  const ticks = [];
  for (let t = Math.floor(from / step) * step; t <= Math.min(duration, to); t += step) ticks.push(t);

  const scrub = (e: RPointer) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const go = (x: number) => seek((x - rect.left) / zoom);
    go(e.clientX);
    const move = (m: globalThis.PointerEvent) => go(m.clientX);
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
  };

  const dragBlock = (id: string, mode: 'move' | 'start' | 'end') => (e: RPointer) => {
    e.stopPropagation();
    select([id]);
    const i = project.captions.findIndex((c) => c.id === id);
    const c = project.captions[i];
    const min = project.captions[i - 1]?.end ?? 0;
    const max = project.captions[i + 1]?.start ?? duration;
    const x0 = e.clientX;
    const key = `block:${id}:${Date.now()}`;
    let moved = false;
    const move = (m: globalThis.PointerEvent) => {
      const d = (m.clientX - x0) / zoom;
      if (!moved && Math.abs(m.clientX - x0) < 3) return;
      moved = true;
      const next = mode === 'move' ? { ...moveCaption(c, clamp(c.start + d, min, Math.max(min, max - (c.end - c.start)))), edited: true }
        : mode === 'start' ? resizeCaption(c, clamp(c.start + d, min, c.end - 0.1), c.end)
        : resizeCaption(c, c.start, clamp(c.end + d, c.start + 0.1, Math.max(max, c.end)));
      edit((doc) => ({ captions: doc.captions.map((q) => (q.id === id ? next : q)) }), key);
    };
    const up = () => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up);
      if (!moved) seek(c.start + 0.001);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
  };

  return (
    <div className={`timeline flex shrink-0 flex-col border-t border-line bg-panel ${collapsed ? 'h-10' : 'timeline-open'}`}>
      <div className="flex h-10 shrink-0 items-center gap-2 px-3">
        <button type="button" aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)} className="flex items-center gap-1.5 font-medium">
          <span className={collapsed ? '-rotate-90' : ''}><Icon name="down" size={14} /></span>Timeline
        </button>
        <span className="text-mute">{project.captions.length} captions</span>
        <span className="flex-1" />
        {!collapsed && <>
          <span className="text-xs text-mute">Zoom</span><input type="range" aria-label="Timeline zoom" className="w-28" min={4} max={240} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
          <Button variant="quiet" onClick={() => setZoom(fitZoom)}>Fit</Button>
        </>}
      </div>
      {!collapsed && (
        <div ref={scroller} className="min-h-0 flex-1 overflow-auto select-none" data-testid="timeline">
          <div className="relative h-full" style={{ width: width + LABEL * 2 }}>
            <div className="relative ml-4" style={{ width }}>
              <div className="time-ruler relative h-6 cursor-text" onPointerDown={scrub}>
                {ticks.filter(t => (duration - t) * zoom > 38).map((t) => <span key={t} className="absolute top-1 text-[10.5px] text-mute" style={{ left: t * zoom }}>{shortTime(t).slice(0, step < 1 ? 7 : 5)}</span>)}
              </div>
              <div className="relative h-11" onPointerDown={scrub}>
                {project.captions.filter((c) => c.end >= from - 1 && c.start <= to + 1).map((c) => {
                  const on = selected.includes(c.id);
                  const live = time >= c.start && time < c.end;
                  return (
                    <div key={c.id} data-testid="block" onPointerDown={dragBlock(c.id, 'move')} title={captionText(c)}
                      className={`group absolute inset-y-1 flex cursor-grab items-center overflow-hidden rounded-lg px-2.5 ${on ? 'bg-pick/25 ring-1 ring-pick' : live ? 'timeline-active' : 'timeline-clip'}`}
                      style={{ left: c.start * zoom, width: Math.max(4, (c.end - c.start) * zoom - 2) }}>
                      <span className="truncate">{captionText(c)}</span>
                      <span aria-label="Trim start" onPointerDown={dragBlock(c.id, 'start')} className="absolute inset-y-2 left-0.5 w-1 cursor-ew-resize rounded bg-white/0 group-hover:bg-white/40" />
                      <span aria-label="Trim end" onPointerDown={dragBlock(c.id, 'end')} className="absolute inset-y-2 right-0.5 w-1 cursor-ew-resize rounded bg-white/0 group-hover:bg-white/40" />
                    </div>
                  );
                })}
              </div>
              <div className="dark-surface relative mt-1 overflow-hidden rounded-lg bg-ground" onPointerDown={scrub}>
                {frames === null ? <div role="status" className="flex h-10 items-center gap-2 px-3 text-xs text-mute"><Spinner size={13} />Loading frames…</div> : frames.length > 0 && <div className="flex h-8 opacity-85">{frames.map((f, i) => <span key={i} className="h-full flex-1 bg-cover bg-center" style={{ backgroundImage: `url(${f})` }} />)}</div>}
                <div className="relative h-[34px]">
                  <canvas ref={canvas} className="absolute top-0" style={{ left: Math.max(0, view.left - LABEL) }} />
                  {!wave.length && <span className="sticky left-4 block pt-2 text-[11px] text-mute">No audio waveform</span>}
                </div>
              </div>
              <div className="playhead pointer-events-none absolute inset-y-0 z-10 w-px bg-cue" style={{ left: time * zoom }}><div className="h-2.5 w-2.5 -translate-x-[4.5px] rounded-full bg-cue" /></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
