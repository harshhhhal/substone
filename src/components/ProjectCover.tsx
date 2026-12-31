import { useEffect, useRef } from 'react';
import { AudioLines, Captions, Film } from 'lucide-react';
import { db } from '../lib/db';
import { stamp } from '../lib/util';
import { mediaKey, type ProjectSummary } from '../store/app';

const covers = ['#493b70', '#335864', '#664446', '#32594f', '#635032'];
const api = import.meta.env.VITE_API_URL?.replace(/\/$/, '');

export function ProjectCover({ project: p }: { project: ProjectSummary }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const audio = /\.(mp3|wav|ogg|aac|flac|m4a)$/i.test(p.mediaName ?? '');
  const Glyph = audio ? AudioLines : p.mediaName ? Film : Captions;
  useEffect(() => {
    const canvas = ref.current!;
    if (audio || !p.mediaName) return;
    const video = document.createElement('video');
    let url = '', disposed = false;
    const release = () => {
      video.onerror = video.onseeked = video.onloadedmetadata = null;
      video.removeAttribute('src');
      video.load();
      if (url) URL.revokeObjectURL(url);
    };
    const local = async () => {
      video.onerror = release;
      const blob = await db.get<Blob>('blobs', mediaKey(p.id)).catch(() => null);
      if (disposed || !blob) return;
      url = URL.createObjectURL(blob);
      video.src = url;
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || disposed) return;
      observer.disconnect();
      video.muted = true;
      video.preload = 'metadata';
      video.onloadedmetadata = () => {
        if (!video.videoWidth) return release();
        video.currentTime = Math.min(2, video.duration * 0.18);
      };
      video.onseeked = () => {
        const ctx = canvas.getContext('2d');
        if (ctx && !disposed) {
          const scale = Math.max(canvas.width / video.videoWidth, canvas.height / video.videoHeight);
          const w = video.videoWidth * scale, h = video.videoHeight * scale;
          if (video.videoWidth < video.videoHeight) {
            // Keep portrait footage in frame and fill the sides with a soft backdrop.
            ctx.filter = 'blur(18px) brightness(0.65)';
            ctx.drawImage(video, -30, (canvas.height - h) / 2, w + 60, h);
            ctx.filter = 'none';
            const fit = canvas.height * video.videoWidth / video.videoHeight;
            ctx.drawImage(video, (canvas.width - fit) / 2, 0, fit, canvas.height);
          } else {
            ctx.drawImage(video, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
          }
        }
        release();
      };
      // The media endpoint supports range requests, avoiding a full download
      // when a project is restored on a new browser.
      if (api) {
        video.onerror = () => void local();
        video.src = api + '/api/projects/' + encodeURIComponent(p.id) + '/media';
      } else void local();
    }, { rootMargin: '120px' });
    observer.observe(canvas);
    return () => { disposed = true; observer.disconnect(); release(); };
  }, [audio, p.id, p.mediaName]);
  const color = covers[p.id.charCodeAt(p.id.length - 1) % covers.length];
  return (
    <span className="project-cover" style={{ background: 'radial-gradient(ellipse at 50% 0%, ' + color + ', #15151e)' }}>
      <Glyph size={32} strokeWidth={1.5} className="text-white/65" />
      <canvas ref={ref} width={576} height={324} aria-hidden />
      {p.preview && <span dir="auto" className="cover-caption">{p.preview}</span>}
      <span className="cover-duration">{stamp(p.duration).slice(p.duration >= 3600 ? 0 : 3, 8)}</span>
    </span>
  );
}
