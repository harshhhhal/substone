import type { Caption, CaptionStyle, GroupingSettings, Word } from '../types';
import { joinReadings } from './script';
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
  // Multi-syllable readings and manual joins share their original audio anchors.
  // Match the unchanged ends by whole timed words, including embedded spaces.
  if (c.words.some(w => w.nativeText != null || w.devanagari != null)) {
    let a = 0, b = c.words.length;
    let middle = parts.join(' ');
    while (a < b && middle.startsWith(c.words[a].text + ' ')) {
      middle = middle.slice(c.words[a++].text.length + 1);
    }
    while (b > a && middle.endsWith(' ' + c.words[b - 1].text)) {
      middle = middle.slice(0, -c.words[--b].text.length - 1);
    }
    const changed = c.words.slice(a, b);
    if (middle && changed.length && changed.some(w => w.nativeText != null || w.devanagari != null)) {
      const chunks = middle.split(' ');
      const replacement = chunks.length === changed.length ? changed.map((w, i) => ({ ...w, text: chunks[i] }))
        : changed.length === 1 ? [{ ...changed[0], text: middle }] : [joinReadings(changed, middle)];
      return { ...c, edited: true, words: [...c.words.slice(0, a), ...replacement, ...c.words.slice(b)] };
    }
  }
  if (parts.length === c.words.length) {
    return { ...c, edited: true, words: c.words.map((w, i) => ({ ...w, text: parts[i] })) };
  }
  // Retain the two untouched ends of a line, including IDs used by
  // selection, keyword marks, spelling overrides and per-word motion.
  const before = c.words.slice();
  let left = 0, right = 0;
  while (left < parts.length && before[left]?.text === parts[left]) left++;
  while (right < parts.length - left && right < before.length - left &&
    before[before.length - right - 1].text === parts[parts.length - right - 1]) right++;
  const prefix = before.slice(0, left);
  const suffix = before.slice(before.length - right);
  const changed = parts.slice(left, parts.length - right);
  let start = prefix.at(-1)?.end ?? c.start;
  let end = suffix[0]?.start ?? c.end;
  if (changed.length && end - start < changed.length * .025) {
    // Insertions between touching words borrow only the adjacent intervals.
    const prev = prefix.at(-1);
    if (prev) {
      start = round((prev.start + prev.end) / 2);
      prefix[prefix.length - 1] = { ...prev, end: start };
    }
    if (suffix.length) {
      end = round((suffix[0].start + suffix[0].end) / 2);
      suffix[0] = { ...suffix[0], start: end };
    }
  }
  const fresh = timeWords(changed.join(' '), start, end);
  let cursor = left;
  const middle = fresh.map(word => {
    const match = before.findIndex((w, i) => i >= cursor && i < before.length - right && w.text === word.text);
    if (match < 0) return word;
    cursor = match + 1;
    return { ...before[match], start: word.start, end: word.end };
  });
  return { ...c, edited: true, words: [...prefix, ...middle, ...suffix] };
}

const make = (words: Word[], like: Caption, edited = false): Caption => ({
  id: uid('cap'),
  start: words[0].start,
  end: words[words.length - 1].end,
  words,
  styleId: like.styleId,
  styleOverride: like.styleOverride,
  animationId: like.animationId,
  speaker: like.speaker,
  edited,
});

/**
 * Re-group captions. Word text is never changed, so manual corrections survive.
 * Each word keeps the style and animation of the caption it came from.
 */
export function regroup(caps: Caption[], g: GroupingSettings, duration?: number): Caption[] {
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
      const differentStyle = prev.c !== item.c && (prev.c.styleId !== item.c.styleId ||
        prev.c.animationId !== item.c.animationId || JSON.stringify(prev.c.styleOverride) !== JSON.stringify(item.c.styleOverride));
      if (tooLong || pause || differentStyle || prev.c.speaker !== item.c.speaker) flush();
    }
    bucket.push(item);
    const limit = g.mode === 'words' ? g.wordsPerCaption : g.maxWords;
    const chars = bucket.map((b) => b.w.text).join(' ').length;
    if (bucket.length >= limit || chars >= g.maxChars * 2 || (g.mode === 'sentence' && sentenceEnd.test(item.w.text))) flush();
  }
  flush();
  return applyTiming(out, g, duration);
}

/** Enforce minimum duration, maximum duration and gap between neighbouring captions. */
export function applyTiming(caps: Caption[], g: GroupingSettings, duration = Infinity): Caption[] {
  return caps.map((c, i) => {
    const next = caps[i + 1];
    const lastWordStart = c.words[c.words.length - 1]?.start ?? c.start;
    let end = clamp(c.end, c.start + g.minDuration, c.start + Math.max(g.maxDuration, g.minDuration));
    if (next) end = Math.min(end, Math.max(lastWordStart + 0.05, next.start - g.gap));
    if (duration > c.start) end = Math.min(end, duration);
    if (lastWordStart >= end && end - c.start >= .1) return resizeCaption(c, c.start, end);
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
  const s = round(Math.max(0, start));
  const e = round(Math.max(end, s + 0.1));
  // Keep inner timestamps when trimming silence. Compress proportionally
  // when the trim would otherwise leave a word with no screen time.
  const compress = c.words.some(w => w.end <= s || w.start >= e);
  const retime = (t: number) => round(s + (t - c.start) / Math.max(.001, c.end - c.start) * (e - s));
  const words = c.words.map(w => compress ? { ...w, start: retime(w.start), end: retime(w.end) } : { ...w });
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

function pageSize(count: number, limit?: number) {
  return !limit || limit < 1 || count <= limit ? count : Math.ceil(count / Math.ceil(count / limit));
}

export function captionPageStart(c: Caption, limit: number | undefined, time: number): number {
  const size = pageSize(c.words.length, limit);
  if (size === c.words.length) return 0;
  const next = c.words.findIndex(w => w.start > time);
  const current = next < 0 ? c.words.length - 1 : Math.max(0, next - 1);
  return Math.floor(current / size) * size;
}

// Display short groups without modifying the stored cue, its word IDs or timing.
export function captionPage(c: Caption, limit: number | undefined, from: number): Caption {
  const size = pageSize(c.words.length, limit);
  if (size === c.words.length) return c;
  return { ...c, words: c.words.slice(from, from + size),
    start: from ? c.words[from].start : c.start, end: c.words[from + size]?.start ?? c.end };
}

/** Split a cue around its first run of keywords: lead-in, hero, trailer. */
export function lockupParts(c: Caption, keys: Set<string>) {
  const all = c.words.map((_, i) => i);
  let from = all.findIndex(i => keys.has(c.words[i].id));
  if (from < 0) from = Math.max(0, all.length - 1);
  let to = from + 1;
  while (to < all.length && keys.has(c.words[to].id)) to++;
  return { lead: all.slice(0, from), hero: all.slice(from, to), tail: all.slice(to) };
}

/** Group words into rows. Stacked layouts give each keyword a row of its own. */
export function captionRows(c: Caption, s: CaptionStyle, keys: Set<string>, maxChars: number, time: number): number[][] {
  const all = c.words.map((_, i) => i);
  if (s.wrap && s.layout === 'lines' && s.rowPattern && all.length > 1) {
    if (s.rowPattern === 'tower') return all.map(i => [i]);
    const mid = Math.ceil(all.length / 2);
    return [all.slice(0, mid), all.slice(mid)];
  }
  if (s.layout === 'lockup') {
    const { lead, hero, tail } = lockupParts(c, keys);
    return [lead, hero, tail].filter(row => row.length);
  }
  if ((s.layout === 'phrase' || s.layout === 'bracket') && s.wrap && keys.size) {
    // Keep adjacent highlights together, even when the user picks a whole phrase.
    const runs: number[][] = [];
    for (const i of all) {
      if (!i || keys.has(c.words[i].id) !== keys.has(c.words[i - 1].id)) runs.push([]);
      runs[runs.length - 1].push(i);
    }
    if (runs.length <= s.maxLines) return runs;
  }
  if (s.layout === 'solo') {
    // Hold the last word through short pauses, including when seeking backwards.
    const next = c.words.findIndex(w => w.start > time);
    return all.length ? [[next < 0 ? all.length - 1 : Math.max(0, next - 1)]] : [];
  }
  if ((s.layout === 'pairs' || s.layout === 'spread') && s.wrap) {
    const count = Math.max(s.layout === 'pairs' ? 2 : 4, Math.ceil(all.length / Math.max(1, s.maxLines)));
    return Array.from({ length: Math.ceil(all.length / count) }, (_, i) => all.slice(i * count, (i + 1) * count));
  }
  if (s.layout === 'stack' || s.layout === 'steps') {
    const out: number[][] = [];
    let run: number[] = [];
    for (const i of all) {
      if (keys.has(c.words[i].id)) { if (run.length) out.push(run); out.push([i]); run = []; }
      else { run.push(i); if (run.length === 3) { out.push(run); run = []; } }
    }
    if (run.length) out.push(run);
    if (s.wrap && out.length <= s.maxLines) return out;
  }
  if (!s.wrap) return [all];
  const starts = breakLines(c.words.map((w) => w.text), maxChars, s.maxLines);
  return starts.map((from, i) => all.slice(from, starts[i + 1]));
}
