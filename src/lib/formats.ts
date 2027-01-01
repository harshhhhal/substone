import type { Caption, CaptionStyle } from '../types';
import { breakLines, timeWords } from './captions';
import { parseTime, stamp, uid } from './util';

const lines = (c: Caption, maxChars: number, maxLines: number) => {
  const w = c.words.map((x) => x.text);
  const s = breakLines(w, maxChars, maxLines);
  return s.map((from, i) => w.slice(from, s[i + 1]).join(' '));
};
const sorted = (caps: Caption[]) => [...caps].sort((a, b) => a.start - b.start);

export const toSRT = (caps: Caption[], maxChars = 42, maxLines = 2) =>
  sorted(caps).map((c, i) => `${i + 1}\n${stamp(c.start, ',')} --> ${stamp(c.end, ',')}\n${lines(c, maxChars, maxLines).join('\n')}\n`).join('\n');

const escVtt = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const toVTT = (caps: Caption[], maxChars = 42, maxLines = 2) =>
  'WEBVTT\n\n' + sorted(caps).map((c) => `${stamp(c.start)} --> ${stamp(c.end)}\n${escVtt(lines(c, maxChars, maxLines).join('\n'))}\n`).join('\n');

/** ASS colours are &HAABBGGRR, where AA 00 is opaque. */
export function assColor(hex: string, opacity = 1) {
  const h = hex.replace('#', '').padEnd(6, '0');
  const a = Math.round((1 - opacity) * 255).toString(16).padStart(2, '0');
  return `&H${a}${h.slice(4, 6)}${h.slice(2, 4)}${h.slice(0, 2)}`.toUpperCase();
}
const assTime = (t: number) => {
  const cs = Math.round(t * 100);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${Math.floor(cs / 360000)}:${p(Math.floor(cs / 6000) % 60)}:${p(Math.floor(cs / 100) % 60)}.${p(cs % 100)}`;
};

/** Styled export. Carries typography, colours and position, not the animations. */
export function toASS(caps: Caption[], styles: CaptionStyle[], width = 1920, height = 1080, v4plus = true) {
  const k = Math.min(width, height) / 1080;
  const used: CaptionStyle[] = [];
  const names = new Map<string, string>();
  const styleFor = (c: Caption) => {
    const base = styles.find((s) => s.id === c.styleId) ?? styles[0];
    const merged = { ...base, ...c.styleOverride };
    const key = JSON.stringify(merged);
    if (!names.has(key)) {
      names.set(key, `Style${used.length + 1}`);
      used.push(merged);
    }
    return { s: merged, name: names.get(key)! };
  };
  const events = sorted(caps).map((c) => {
    const { s, name } = styleFor(c);
    let text = lines(c, 42, s.maxLines).join('\\N').replace(/[{}]/g, '');
    if (s.textCase === 'uppercase') text = text.toUpperCase().replace(/\\N/g, '\\N');
    if (s.textCase === 'lowercase') text = text.toLowerCase().replace(/\\n/g, '\\N');
    const an = { bottom: 1, middle: 4, top: 7 }[s.anchor] + { left: 0, center: 1, right: 2 }[s.align];
    const box = Math.min(s.width, 100 - 2 * s.safeMargin);
    const left = Math.max(s.safeMargin, Math.min(100 - s.safeMargin - box, s.x - box / 2));
    const px = left + box * { left: 0, center: .5, right: 1 }[s.align];
    const py = Math.max(s.safeMargin, Math.min(100 - s.safeMargin, s.y));
    const pos = `{\\an${an}\\pos(${Math.round((px / 100) * width)},${Math.round((py / 100) * height)})}`;
    return `Dialogue: ${v4plus ? '0' : 'Marked=0'},${assTime(c.start)},${assTime(c.end)},${name},,0,0,0,,${pos}${text}`;
  });
  const styleLines = used.map((s, i) => {
    const primary = assColor(s.color, s.opacity);
    const outline = assColor(s.strokeColor);
    const back = assColor(s.background ? s.backgroundColor : s.shadowColor, s.background ? s.backgroundOpacity : 0.6);
    const common = `Style${i + 1},${s.fontFamily},${Math.round(s.fontSize * k)},${primary},${assColor(s.activeColor)},${outline},${back},${s.fontWeight >= 600 ? -1 : 0},${s.italic ? -1 : 0}`;
    const border = `${s.background ? 3 : 1},${+(s.strokeWidth * k).toFixed(1)},${s.shadow ? +(Math.abs(s.shadowY) * k).toFixed(1) : 0}`;
    return v4plus
      ? `Style: ${common},0,0,100,100,${+(s.letterSpacing * k).toFixed(1)},0,${border},2,0,0,0,1`
      : `Style: ${common},${border},2,0,0,0,0,1`;
  });
  const format = v4plus
    ? 'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding'
    : 'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, TertiaryColour, BackColour, Bold, Italic, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, AlphaLevel, Encoding';
  return [
    '[Script Info]', `ScriptType: v4.00${v4plus ? '+' : ''}`, `PlayResX: ${width}`, `PlayResY: ${height}`, 'WrapStyle: 2', '',
    v4plus ? '[V4+ Styles]' : '[V4 Styles]', format, ...styleLines, '',
    '[Events]', `Format: ${v4plus ? 'Layer' : 'Marked'}, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text`, ...events, '',
  ].join('\n');
}

/** Read SRT or VTT. Word timings are estimated within each cue. */
export function parseSubtitles(src: string, styleId: string, animationId: string): Caption[] {
  const blocks = src.replace(/^\uFEFF/, '').replace(/\r/g, '').split(/\n{2,}/);
  const out: Caption[] = [];
  for (const b of blocks) {
    const ls = b.split('\n');
    const i = ls.findIndex((l) => l.includes('-->'));
    if (i < 0) continue;
    const [a, z] = ls[i].split('-->');
    const start = parseTime(a);
    const end = parseTime(z.trim().split(/\s+/)[0]);
    const text = ls.slice(i + 1).join(' ').replace(/<[^>]+>|\{[^}]*\}/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();
    if (start === null || end === null || end <= start || !text) continue;
    out.push({ id: uid('cap'), start, end, styleId, animationId, words: timeWords(text, start, end) });
  }
  return out.sort((x, y) => x.start - y.start);
}
