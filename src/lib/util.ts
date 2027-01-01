export const uid = (p = 'id') => `${p}_${Math.random().toString(36).slice(2, 9)}`;
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const round = (v: number) => Math.round(v * 1000) / 1000;

/** 00:00:00,000 style timestamps. */
export function stamp(t: number, sep = '.'): string {
  const ms = Math.round(Math.max(0, t) * 1000);
  const p = (n: number, l = 2) => String(n).padStart(l, '0');
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}${sep}${p(ms % 1000, 3)}`;
}
export const shortTime = (t: number) => stamp(t).slice(3, 11);

export function parseTime(s: string): number | null {
  const parts = s.trim().replace(',', '.').split(':');
  if (parts.length > 3 || parts.some(x => !/^(?:\d+\.?\d*|\.\d+)$/.test(x))) return null;
  const seconds = parts.reduce((acc, x) => acc * 60 + Number(x), 0);
  return Number.isFinite(seconds) ? seconds : null;
}

export function download(name: string, content: string | Blob, type = 'text/plain;charset=utf-8') {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export const safeFileName = (s: string) => s.replace(/[<>:"/\\|?*\x00-\x1f]/g, '').trim() || 'captions';
