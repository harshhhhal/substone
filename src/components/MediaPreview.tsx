import { useEffect, useRef, useState } from 'react';
import { AudioLines, Film, Pause, Play, Volume2, VolumeX, Maximize, Minimize } from 'lucide-react';
import { useEditor, styleOf } from '../store/editor';
import { useAnimations } from '../store/app';
import { activeCaptions, captionText } from '../lib/captions';
import { stamp } from '../lib/util';
import { CaptionView } from './CaptionRenderer';
import { Spinner } from './Activity';
import type { ExportSettings, Project } from '../types';

export function MediaPreview({ project, output, subtitles = false }: { project: Project; output?: ExportSettings; subtitles?: boolean }) {
  const src = useEditor(s => s.mediaUrl);
  const animations = useAnimations(project.motionPresets);
  const video = useRef<HTMLVideoElement>(null);
  const player = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  const [size, resize] = useState({ width: 0, height: 0 });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [playing, play] = useState(false);
  const [muted, mute] = useState(false);
  const first = project.captions[0];
  const initial = output && first ? first.start + Math.min(.6, (first.end - first.start) / 2) : 0;
  const [time, setTime] = useState(initial);
  const overlay = output?.kind === 'overlay';
  const w = output?.resolution === 'Custom' ? output.customWidth : project.media?.width || 1920;
  const h = output?.resolution === 'Custom' ? output.customHeight : project.media?.height || 1080;
  const scale = Math.min(size.width / w, size.height / h);
  useEffect(() => {
    const sync = () => setExpanded(document.fullscreenElement === player.current);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  const canPlay = !!src && !failed;
  const virtual = !src && !!output && project.captions.length > 0;
  const cursor = useRef(initial);
  const seek = (t: number) => {
    cursor.current = t;
    setTime(t);
    if (video.current) video.current.currentTime = t;
  };
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => resize(entry.contentRect));
    observer.observe(area.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let previous = performance.now();
    const tick = () => {
      if (virtual) {
        const now = performance.now();
        cursor.current = Math.min(project.duration, cursor.current + (now - previous) / 1000);
        previous = now;
        setTime(cursor.current);
        if (cursor.current >= project.duration) { play(false); return; }
      } else if (video.current && !video.current.seeking) setTime(video.current.currentTime);
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [playing, virtual, project.duration]);
  const clock = (t: number) => stamp(t).slice(project.duration >= 3600 ? 0 : 3, 8);
  return (
    <div ref={player} className="media-preview" data-portrait={h > w}>
      <div ref={area} className="preview-area">
        <div className={'preview-canvas ' + (overlay ? 'checker' : '')} style={{ width: w * scale, height: h * scale }}>
          {src && <video ref={video} src={src} preload="auto" playsInline muted={muted}
            className={overlay || !project.media?.width ? 'invisible' : ''}
            onLoadedMetadata={e => { e.currentTarget.currentTime = initial; }}
            onWaiting={() => setLoading(true)} onCanPlay={() => setLoading(false)}
            onPlaying={() => { play(true); setLoading(false); }} onPause={() => play(false)}
            onError={() => { setFailed(true); setLoading(false); }} />}
          {!overlay && !output && canPlay && !project.media?.width && <AudioLines size={50} />}
          {subtitles && <div className="subtitle-sample">{activeCaptions(project.captions, time).map(c => <p key={c.id} dir="auto">{captionText(c)}</p>)}</div>}
          {scale > 0 && (overlay || output?.burnIn) && activeCaptions(project.captions, time).map(c =>
            <CaptionView key={c.id} caption={c} cueIndex={project.captions.indexOf(c)} style={styleOf(project.styles, c)} animations={animations}
              time={time} k={scale * Math.min(w, h) / 1080} maxChars={project.grouping.maxChars} />)}
        </div>
        {canPlay && loading && <span className="preview-loading" role="status"><Spinner />Loading preview</span>}
        {!canPlay && !subtitles && !overlay && (!output?.burnIn || !project.captions.length) &&
          <span className="no-picture"><Film size={32} />{failed ? 'Preview unavailable' : 'No media attached'}</span>}
      </div>
      <div className="preview-controls">
        <button disabled={!canPlay && !virtual} aria-label={playing ? 'Pause preview' : 'Play preview'} onClick={() => {
          if (virtual) {
            if (time >= project.duration) seek(0);
            play(!playing);
          } else if (playing) video.current?.pause();
          else void video.current?.play().catch(() => setFailed(true));
        }}>{playing ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}</button>
        <span>{clock(time)}</span>
        <input type="range" aria-label="Preview position" value={time} step="0.01" min="0" max={project.duration}
          onChange={e => seek(Number(e.target.value))} />
        <span>{clock(project.duration)}</span>
        <button disabled={!canPlay} aria-label={muted ? 'Unmute preview' : 'Mute preview'} onClick={() => mute(!muted)}>
          {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </button>
        {document.fullscreenEnabled && <button aria-label={expanded ? 'Exit fullscreen' : 'Fullscreen preview'}
          onClick={() => expanded ? document.exitFullscreen() : player.current?.requestFullscreen()}>
          {expanded ? <Minimize size={16} /> : <Maximize size={16} />}
        </button>}
      </div>
    </div>
  );
}
