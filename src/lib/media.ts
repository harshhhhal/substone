import type { MediaInfo } from '../types';

export const isMediaFile = (f: File) => /^(video|audio)\//.test(f.type) || /\.(mp4|mov|webm|mkv|avi|m4v|mp3|wav|aac|m4a|ogg|flac)$/i.test(f.name);
const MAX_DECODE = 400 * 1024 * 1024;

/** Read what the browser can tell us. FFprobe in the backend will be authoritative. */
export async function probeMedia(file: File): Promise<MediaInfo> {
  const url = URL.createObjectURL(file);
  try {
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    await new Promise<void>((resolve, reject) => {
      v.onloadedmetadata = () => resolve();
      v.onerror = () => reject(new Error(`This browser can't play ${file.name}. Convert it to MP4 (H.264) or WebM and import it again.`));
      v.src = url;
    });
    let duration = v.duration;
    if (!isFinite(duration)) {
      // Recorded WebM files often lack a duration until you seek to the end.
      duration = await new Promise<number>((resolve) => {
        const done = () => resolve(isFinite(v.duration) ? v.duration : 0);
        v.ondurationchange = () => isFinite(v.duration) && done();
        v.currentTime = 1e9;
        setTimeout(done, 3000);
      });
    }
    const fps = v.videoWidth ? await estimateFps(v) : null;
    const audio = await readAudio(file);
    return { name: file.name, type: file.type, size: file.size, duration, width: v.videoWidth, height: v.videoHeight, fps, ...audio };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function estimateFps(v: HTMLVideoElement): Promise<number | null> {
  if (!('requestVideoFrameCallback' in v)) return null;
  const times: number[] = [];
  return new Promise((resolve) => {
    const finish = () => {
      v.pause();
      const d = times.slice(1).map((t, i) => t - times[i]).filter((x) => x > 0.001).sort((a, b) => a - b);
      if (d.length < 5) return resolve(null);
      const fps = 1 / d[Math.floor(d.length / 2)];
      const near = [23.976, 24, 25, 29.97, 30, 48, 50, 59.94, 60].sort((a, b) => Math.abs(a - fps) - Math.abs(b - fps))[0];
      const common = Math.abs(near - fps) < 0.6 ? near : undefined;
      resolve(common ?? Math.round(fps * 100) / 100);
    };
    const tick = (_: number, meta: { mediaTime: number }) => {
      times.push(meta.mediaTime);
      if (times.length >= 16) finish();
      else v.requestVideoFrameCallback(tick);
    };
    v.requestVideoFrameCallback(tick);
    v.currentTime = 0;
    v.play().catch(() => resolve(null));
    setTimeout(finish, 1500);
  });
}

async function readAudio(file: File): Promise<{ hasAudio: boolean | null; waveform: number[] }> {
  if (file.size > MAX_DECODE) return { hasAudio: null, waveform: [] };
  const ctx = new AudioContext();
  try {
    const buf = await ctx.decodeAudioData(await file.arrayBuffer());
    const data = buf.getChannelData(0);
    const n = Math.min(4000, Math.max(200, Math.round(buf.duration * 40)));
    const step = Math.floor(data.length / n) || 1;
    const peaks = Array.from({ length: n }, (_, i) => {
      let m = 0;
      for (let j = i * step; j < Math.min(data.length, (i + 1) * step); j += 4) m = Math.max(m, Math.abs(data[j]));
      return m;
    });
    const max = Math.max(...peaks, 0.01);
    return { hasAudio: true, waveform: peaks.map((p) => Math.round((p / max) * 100) / 100) };
  } catch {
    return { hasAudio: false, waveform: [] };
  } finally {
    void ctx.close();
  }
}
