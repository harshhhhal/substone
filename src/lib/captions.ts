import type { Caption, GroupingSettings, Word } from '../types';
import { clamp, round, uid } from './util';

export const captionText = (c: Caption) => c.words.map((w) => w.text).join(' ');
export const allWords = (caps: Caption[]) => caps.flatMap((c) => c.words);
const sentenceEnd = /[.!?।۔؟。！？]["')\]]?$/;

/** Spread a string over a time range, giving longer words more time. */
export function timeWords(text: string, start: number, end: number): Word[] {
  const parts = text.split(/\s+/).filter(Boolean);
  const total = parts.reduce((n, p) => n + p.length + 1, 0);
  let t = start;
  return parts.map((p, i) => {
    const next = i === parts.length - 1 ? end : t + ((end - start) * (p.length + 1)) / total;
    const w = { id: uid('w'), text: p, start: round(t), end: round(next) };
    t = next;
    return w;
  });
}

/** Change a caption's text while keeping word timings and word settings where the words are unchanged. */
export function retext(c: Caption, text: string): Caption {
  const parts = text.split(/\s+/).filter(Boolean);
  if (parts.join(' ') === captionText(c)) return c;
  if (parts.length === c.words.length) {
    return { ...c, edited: true, words: c.words.map((w, i) => ({ ...w, text: parts[i] })) };
  }
  const fresh = timeWords(parts.join(' '), c.start, c.end);
  return { ...c, edited: true, words: fresh };
}

const make = (words: Word[], like: Pick<Caption, 'styleId' | 'animationId' | 'speaker'>, edited = false): Caption => ({
  id: uid('cap'),
  start: words[0].start,
  end: words[words.length - 1].end,
  words,
  styleId: like.styleId,
  animationId: like.animationId,
  speaker: like.speaker,
  edited,
});

/**
 * Re-group captions. Word text is never changed, so manual corrections survive.
 * Each word keeps the style and animation of the caption it came from.
 */
export function regroup(caps: Caption[], g: GroupingSettings): Caption[] {
  const flat = caps.flatMap((c) => c.words.map((w) => ({ w, c })));
  const out: Caption[] = [];
  let bucket: typeof flat = [];
  const flush = () => {
    if (!bucket.length) return;
    out.push(make(bucket.map((b) => b.w), bucket[0].c, bucket.some((b) => b.c.edited)));
    bucket = [];
  };
  for (const item of flat) {
    const prev = bucket[bucket.length - 1];
    if (prev) {
      const tooLong = item.w.end - bucket[0].w.start > g.maxDuration;
      const pause = item.w.start - prev.w.end > 0.8;
      if (tooLong || pause || prev.c.speaker !== item.c.speaker) flush();
    }
    bucket.push(item);
    const limit = g.mode === 'words' ? g.wordsPerCaption : g.maxWords;
    const chars = bucket.map((b) => b.w.text).join(' ').length;
    if (bucket.length >= limit || chars >= g.maxChars * 2 || (g.mode === 'sentence' && sentenceEnd.test(item.w.text))) flush();
  }
  flush();
  return applyTiming(out, g);
}

/** Enforce minimum duration, maximum duration and gap between neighbouring captions. */
export function applyTiming(caps: Caption[], g: GroupingSettings): Caption[] {
  return caps.map((c, i) => {
    const next = caps[i + 1];
    const lastWordStart = c.words[c.words.length - 1]?.start ?? c.start;
    let end = clamp(c.end, c.start + g.minDuration, c.start + Math.max(g.maxDuration, g.minDuration));
    if (next) end = Math.min(end, Math.max(lastWordStart + 0.05, next.start - g.gap));
    return fit({ ...c, end: round(end) });
  });
}

/** Keep every word inside its caption. */
export function fit(c: Caption): Caption {
  return {
    ...c,
    words: c.words.map((w) => {
      const start = clamp(w.start, c.start, c.end);
      return { ...w, start: round(start), end: round(clamp(w.end, start, c.end)) };
    }),
  };
}

/** Shift speech cues together, even when the first caption starts at zero.
 * Reject shifts that would erase a word at either edge of the media. */
export function shiftSpeech(caps: Caption[], seconds: number, duration: number): Caption[] | null {
  const shift = (t: number) => round(clamp(t + seconds, 0, duration));
  const result: Caption[] = [];
  for (const c of caps) {
    const start = shift(c.start), end = shift(c.end);
    const words = c.words.map(w => ({ ...w, start: shift(w.start), end: shift(w.end) }));
    if (end <= start || words.some((w, i) => w.end <= w.start && c.words[i].end > c.words[i].start)) return null;
    result.push({ ...c, start, end, words, edited: true });
  }
  return result;
}

export function moveCaption(c: Caption, start: number): Caption {
  const d = Math.max(0, start) - c.start;
  return { ...c, start: round(c.start + d), end: round(c.end + d), words: c.words.map((w) => ({ ...w, start: round(w.start + d), end: round(w.end + d) })) };
}

export function resizeCaption(c: Caption, start: number, end: number): Caption {
  const s = round(Math.max(0, Math.min(start, end - 0.1)));
  const e = round(Math.max(end, s + 0.1));
  const words = c.words.map((w) => ({ ...w }));
  if (words.length) {
    words[0].start = s;
    words[words.length - 1].end = e;
  }
  return fit({ ...c, start: s, end: e, words, edited: true });
}

export function splitCaption(c: Caption, wordIndex: number): Caption[] {
  if (wordIndex <= 0 || wordIndex >= c.words.length) return [c];
  const a = c.words.slice(0, wordIndex);
  const b = c.words.slice(wordIndex);
  return [
    { ...c, words: a, end: a[a.length - 1].end, edited: true },
    { ...c, id: uid('cap'), words: b, start: b[0].start, edited: true },
  ];
}

export const mergeCaptions = (a: Caption, b: Caption): Caption => ({ ...a, start: Math.min(a.start, b.start), end: Math.max(a.end, b.end), words: [...a.words, ...b.words], edited: true });

export function searchReplace(caps: Caption[], find: string, replace: string, matchCase: boolean) {
  if (!find) return { captions: caps, count: 0 };
  const re = new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), matchCase ? 'g' : 'gi');
  let count = 0;
  const captions = caps.map((c) => {
    const text = captionText(c);
    const hits = text.match(re)?.length ?? 0;
    if (!hits) return c;
    count += hits;
    return retext(c, text.replace(re, () => replace));
  }).filter((c) => c.words.length);
  return { captions, count };
}

/** Balanced line breaking. Returns the word index that starts each line. */
export function breakLines(words: string[], maxChars: number, maxLines: number): number[] {
  const total = words.join(' ').length;
  const lines = clamp(Math.ceil(total / Math.max(1, maxChars)), 1, Math.max(1, maxLines));
  const target = total / lines;
  const starts = [0];
  let len = 0;
  words.forEach((w, i) => {
    const next = len ? len + 1 + w.length : w.length;
    if (len && starts.length < lines && (next > maxChars || next - target > target - len)) {
      starts.push(i);
      len = w.length;
    } else len = next;
  });
  return starts;
}

export const activeCaptions = (caps: Caption[], t: number) => caps.filter((c) => t >= c.start && t < c.end);
