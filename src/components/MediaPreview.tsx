import { useEffect, useRef, useState } from 'react';
import { AudioLines, Film, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useEditor, styleOf } from '../store/editor';
import { useAnimations } from '../store/app';
import { activeCaptions } from '../lib/captions';
import { stamp } from '../lib/util';
import { CaptionView } from './CaptionRenderer';
import { Spinner } from './Activity';
import type { ExportSettings, Project } from '../types';

export function MediaPreview({ project, output }: { project: Project; output?: ExportSettings }) {
  const src = useEditor(s => s.mediaUrl);
  const animations = useAnimations();
  const video = useRef<HTMLVideoElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const [size, resize] = useState({ width: 0, height: 0 });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [playing, play] = useState(false);
  const [muted, mute] = useState(false);
  const initial = output ? Math.min(project.duration, (project.captions[0]?.start ?? 0) + 0.6) : 0;
  const [time, setTime] = useState(initial);
  const overlay = output?.kind === 'overlay';
  const w = output?.resolution === 'Custom' ? output.customWidth : project.media?.width || 1920;
  const h = output?.resolution === 'Custom' ? output.customHeight : project.media?.height || 1080;
  const scale = Math.min(size.width / w, size.height / h);
  const canPlay = !!src && !failed;
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => resize(entry.contentRect));
    observer.observe(area.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = () => {
      if (video.current && !video.current.seeking) setTime(video.current.currentTime);
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  const clock = (t: number) => stamp(t).slice(project.duration >= 3600 ? 0 : 3, 8);
  return (
    <div className="media-preview">
      <div ref={area} className="preview-area">
        <div className={'preview-canvas ' + (overlay ? 'checker' : '')} style={{ width: w * scale, height: h * scale }}>
          {src && <video ref={video} src={src} preload="auto" playsInline muted={muted}
            className={overlay || !project.media?.width ? 'invisible' : ''}
            onLoadedMetadata={e => { e.currentTarget.currentTime = initial; }}
            onWaiting={() => setLoading(true)} onCanPlay={() => setLoading(false)}
            onPlaying={() => { play(true); setLoading(false); }} onPause={() => play(false)}
            onError={() => { setFailed(true); setLoading(false); }} />}
          {!overlay && !output && canPlay && !project.media?.width && <AudioLines size={50} />}
          {scale > 0 && (overlay || output?.burnIn) && activeCaptions(project.captions, time).map(c =>
            <CaptionView key={c.id} caption={c} style={styleOf(project.styles, c)} animations={animations}
              time={time} k={scale * Math.min(w, h) / 1080} maxChars={project.grouping.maxChars} />)}
        </div>
        {canPlay && loading && <span className="preview-loading" role="status"><Spinner />Loading preview</span>}
        {!canPlay && !overlay && (!output?.burnIn || !project.captions.length) &&
          <span className="no-picture"><Film size={32} />{failed ? 'Preview unavailable' : 'No media attached'}</span>}
      </div>
      <div className="preview-controls">
        <button disabled={!canPlay} aria-label={playing ? 'Pause preview' : 'Play preview'} onClick={() => {
          if (playing) video.current?.pause();
          else void video.current?.play().catch(() => setFailed(true));
        }}>{playing ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}</button>
        <span>{clock(time)}</span>
        <input type="range" aria-label="Preview position" value={time} step="0.01" min="0" max={project.duration}
          onChange={e => { const t = Number(e.target.value); setTime(t); if (video.current) video.current.currentTime = t; }} />
        <span>{clock(project.duration)}</span>
        <button disabled={!canPlay} aria-label={muted ? 'Unmute preview' : 'Mute preview'} onClick={() => mute(!muted)}>
          {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </button>
      </div>
    </div>
  );
}
