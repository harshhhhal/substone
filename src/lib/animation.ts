/**
 * Animation is a pure function of time. The preview calls it every frame, and a
 * Remotion composition can call the same code, which keeps preview and export alike.
 */
import type { AnimationCategory, AnimationPreset, Easing, Emphasis, Entrance, Exit } from '../types';
import { clamp } from './util';

export const ENTRANCES: Entrance[] = ['None', 'Slam', 'Toss', 'Jelly', 'Mask Rise', 'Sweep Bar', 'Iris', 'Ink Write', 'Cascade', 'Liquid', 'Tracking', 'Shutter', 'Decode', 'Cursor Type', 'Split Join', 'Echo Trail', 'Chroma Snap', 'Depth Build', 'Fade', 'Pop', 'Rise and Pop', 'Bounce', 'Slide Up', 'Slide Down', 'Zoom In', 'Zoom Out', 'Typewriter', 'Blur Reveal', 'Flip', 'Split Reveal',
  'Tape Tear', 'Echo Stack', 'Split Flap', 'Rubber Type', 'Arch', 'Dot Matrix', 'Drop Set', 'Whip Pan', 'Rolling Label', 'Fold In', 'Ink Lens', 'Spring Track'];
export const EMPHASES: Emphasis[] = ['None', 'Glide Pill', 'Marker', 'Scribble Circle', 'Scribble Underline', 'Focus Pull', 'Keyword Swell', 'Outline Fill', 'Lift', 'Wave', 'Punch', 'Shake', 'Elastic', 'Color Shift', 'Karaoke', 'Highlight Box', 'Underline', 'Viewfinder'];
export const EXITS: Exit[] = ['None', 'Mask Drop', 'Letter Fall', 'Wipe Out', 'Dissolve Up', 'Collapse', 'Fade Out', 'Slide Out', 'Zoom Out', 'Blur Out', 'Scale Down'];
export const EASINGS: Easing[] = ['linear', 'easeIn', 'easeOut', 'easeInOut', 'back', 'elastic', 'bounce'];
export const CATEGORIES: AnimationCategory[] = ['Kinetic', 'Letters', 'Reveals', 'Highlights', 'Hand-drawn', 'Layered', 'Basics'];

/** Scripts whose letters join or reorder. They animate word by word so shaping stays intact. */
export const isJoinedScript = (s: string) => /[\u0590-\u08FF\u0900-\u0DFF\u0E00-\u0E7F]/.test(s);

export function ease(kind: Easing, p: number): number {
  switch (kind) {
    case 'linear': return p;
    case 'easeIn': return p * p * p;
    case 'easeOut': return 1 - (1 - p) ** 3;
    case 'easeInOut': return p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
    case 'back': return 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2;
    case 'elastic': return p === 0 || p === 1 ? p : 2 ** (-10 * p) * Math.sin((p * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
    case 'bounce': {
      const n = 7.5625, d = 2.75;
      if (p < 1 / d) return n * p * p;
      if (p < 2 / d) return n * (p -= 1.5 / d) * p + 0.75;
      if (p < 2.5 / d) return n * (p -= 2.25 / d) * p + 0.9375;
      return n * (p -= 2.625 / d) * p + 0.984375;
    }
  }
}

/** A copy of the text drawn behind or over it. */
export interface Layer { x: number; y: number; opacity: number; color?: string; outline?: string; clip?: string; front?: boolean }

export interface Frame {
  opacity: number; x: number; y: number; scale: number; sx: number; sy: number; rotate: number; flip: number; blur: number;
  clip?: string;
  hinge?: number;
  shear?: number;
  flap?: number;
  /** Clip applied to the unmoving box around the unit, so motion reads as coming from behind a mask. */
  mask?: string;
  origin?: string;
  layers?: Layer[];
  /** Depth of a solid extruded shadow, px at 1080p. */
  extrude?: number;
  /** Stand-in character while decoding. */
  glyph?: string;
  /** Hide the text itself while layers carry it. */
  ghost?: boolean;
  cursor?: boolean;
}
export const rest = (): Frame => ({ opacity: 1, x: 0, y: 0, scale: 1, sx: 1, sy: 1, rotate: 0, flip: 0, blur: 0 });

export interface Unit { i: number; n: number; keyword?: boolean; fullEntrance?: boolean }
const ONE: Unit = { i: 0, n: 1 };
const vec = { up: [0, 1], down: [0, -1], left: [1, 0], right: [-1, 0] } as const;
const GLYPHS = 'ABCDEFGHKMNPRSTVXZ0123456789#%&$';
const hash = (a: number, b: number) => Math.abs(Math.floor(Math.sin(a * 91.7 + b * 47.3) * 10000));
const MASK = 'inset(-12% -20% -6% -20%)';

/** Leave a readable hold between a staggered entrance and the exit on short cues.
 * Never move the start of a spoken word away from its audio timestamp. */
export function fitMotion(a: AnimationPreset, seconds: number, units: number): AnimationPreset {
  const span = Math.max(.01, seconds);
  const exitDuration = a.exit === 'None' ? a.exitDuration : Math.min(a.exitDuration, span * .24);
  const budget = (span - (a.exit === 'None' ? 0 : exitDuration)) * .8;
  const required = a.delay + a.duration + Math.max(0, units - 1) * a.stagger;
  const ratio = required > budget ? budget / required : 1;
  if (ratio === 1 && exitDuration === a.exitDuration) return a;
  return { ...a, exitDuration, delay: a.delay * ratio, duration: a.duration * ratio, stagger: a.stagger * ratio };
}

export function entranceFrame(a: AnimationPreset, t: number, startAt: number, unit: Unit = ONE): Frame {
  const f = rest();
  if (a.entrance === 'None') return f;
  const since = t - (startAt + a.delay);
  const dur = Math.max(0.01, a.duration);
  // Spoken words must be legible on the first frame of speech. Skip the
  // invisible wind-up, keeping the landing and follow-through on the beat.
  const spoken = a.level === 'word' && a.timing === 'spoken';
  const onset = spoken && !unit.fullEntrance ? (a.entrance === 'Slam' ? 0.5 : 0.25) : 0;
  const raw = clamp(since / dur + onset, 0, 1);
  if (a.entrance === 'Typewriter') return { ...f, opacity: since >= 0 ? 1 : 0 };
  if (a.entrance === 'Cursor Type') return { ...f, opacity: since >= 0 ? 1 : 0, cursor: since >= 0 && since < Math.max(a.stagger, 0.05) };
  if (raw >= 1) return f;
  if (since < 0) return { ...f, opacity: a.entrance === 'Split Reveal' ? 1 : 0, clip: a.entrance === 'Split Reveal' ? 'inset(0 50%)' : undefined };
  const e = ease(a.easing, raw);
  const inv = 1 - e;
  const k = a.intensity;
  const fadeIn = clamp(a.opacity + (1 - a.opacity) * raw * 3, 0, 1);
  const [vx, vy] = vec[a.direction];
  switch (a.entrance) {
    case 'Tape Tear': {
      // One shared time slice per scan band. Seeking backwards reproduces the same tear.
      const tick = Math.floor(raw * 11);
      const layers = Array.from({ length: 7 }, (_, i) => {
        const x = (hash(tick, i + unit.i) % 101 - 50) * k * (1 - raw) ** 2;
        const clip = `inset(${i ? i * 14 - .2 : -20}% -25% ${i === 6 ? -20 : 86 - i * 14}% -25%)`;
        return { x, y: 0, clip, opacity: 1 };
      });
      return { ...f, ghost: true, opacity: fadeIn, layers: layers.flatMap((band, i) => [
        { ...band, x: band.x * 1.5, color: i % 2 ? a.accent : '#ff235c', opacity: 1 - raw }, band,
      ]) };
    }
    case 'Echo Stack':
      return { ...f, opacity: fadeIn, sy: 1 - .45 * inv, layers: [-2, -1, 1, 2].map(n => ({
        x: 0, y: n * 100 * k * inv, opacity: (1 - raw) * (Math.abs(n) === 2 ? .5 : .95),
        outline: Math.abs(n) === 2 ? a.accent : undefined,
      })) };
    case 'Split Flap':
      return { ...f, opacity: fadeIn, flap: 90 * inv, glyph: raw < .44 ? GLYPHS[hash(Math.floor(raw * 9), unit.i) % GLYPHS.length] : undefined };
    case 'Rubber Type': {
      const pull = Math.sin(raw * Math.PI * 2.3) * (1 - raw) * k;
      return { ...f, opacity: fadeIn, origin: '50% 90%', sx: Math.max(.25, 1 - .52 * pull), sy: 1 + .86 * pull, y: 28 * inv };
    }
    case 'Arch': {
      const u = unit.n > 1 ? 2 * unit.i / (unit.n - 1) - 1 : 0;
      return { ...f, opacity: fadeIn, y: (u * u - .75) * 82 * k * inv, rotate: u * 39 * k * inv };
    }
    case 'Dot Matrix':
      return { ...f, opacity: fadeIn, clip: `circle(${5 + 82 * e}% at 50% 50%)`,
        glyph: raw < .29 ? '●' : undefined, scale: .48 + .52 * e };
    case 'Drop Set': {
      const sign = unit.i % 2 ? -1 : 1;
      return { ...f, opacity: fadeIn, y: -115 * k * inv, rotate: sign * (14 + hash(unit.i, 3) % 45) * k * inv,
        origin: sign > 0 ? '0 100%' : '100% 100%' };
    }
    case 'Whip Pan':
      return { ...f, opacity: fadeIn, x: -155 * k * inv, shear: -28 * k * inv, blur: 5 * Math.abs(inv),
        layers: [1, 2, 3, 4].map(i => ({ x: -i * 22 * k * inv, y: 0, opacity: (1 - raw) / i, color: a.accent })) };
    case 'Rolling Label':
      return unit.keyword ? { ...f, y: 92 * inv, flip: -105 * inv, mask: MASK, opacity: fadeIn }
        : { ...f, opacity: fadeIn, x: -12 * inv };
    case 'Fold In':
      return { ...f, opacity: fadeIn, hinge: (unit.i % 2 ? 89 : -89) * inv, origin: unit.i % 2 ? '100% center' : '0 center' };
    case 'Ink Lens':
      return { ...f, opacity: fadeIn, layers: [{ x: 0, y: 0, opacity: 1 - raw ** 5, color: a.accent, front: true,
        clip: `circle(25% at ${raw * 170 - 35}% 50%)` }] };
    case 'Spring Track': {
      const d = (unit.i - (unit.n - 1) / 2) * k * inv;
      return { ...f, opacity: fadeIn, x: d * 33, rotate: d * 7, sy: 1 - .45 * inv, origin: 'center bottom' };
    }
    case 'Rise and Pop':
      return unit.keyword
        ? { ...f, scale: a.scale + (1 - a.scale) * ease('back', raw * raw), origin: '50% 88%', opacity: fadeIn }
        : { ...f, y: a.y * inv, opacity: fadeIn };
    case 'Slam': {
      const land = clamp(raw / 0.55, 0, 1);
      const after = clamp((raw - 0.55) / 0.45, 0, 1);
      f.opacity = clamp(land * 2.5, 0, 1);
      f.scale = 1 + 1.7 * k * (1 - ease('easeIn', land));
      f.blur = 16 * k * (1 - land);
      if (raw > 0.55) { f.x = Math.sin(after * 22) * 7 * k * (1 - after); f.sy = 1 - 0.12 * k * Math.sin(after * Math.PI) * (1 - after); }
      return f;
    }
    case 'Toss': {
      const dir = unit.i % 2 ? -1 : 1;
      const b = ease('back', raw);
      return { ...f, opacity: fadeIn, x: -dir * 34 * k * (1 - e), y: 110 * k * (1 - b), rotate: dir * 24 * k * (1 - b), scale: 0.7 + 0.3 * b };
    }
    case 'Jelly': {
      const wobble = Math.sin(raw * Math.PI * 4) * (1 - raw) ** 2 * 0.45 * k;
      const s = ease('back', clamp(raw * 2, 0, 1));
      return { ...f, opacity: clamp(raw * 5, 0, 1), sx: s * (1 + wobble), sy: s * (1 - wobble), origin: '50% 90%' };
    }
    case 'Mask Rise': return { ...f, y: 105 * inv, rotate: 4 * k * inv, mask: MASK };
    case 'Iris': return { ...f, clip: `circle(${(e * 76).toFixed(1)}% at 50% 50%)`, scale: 1 + 0.18 * k * inv };
    case 'Ink Write': return { ...f, clip: `inset(-30% ${((1 - raw) * 108 - 4).toFixed(1)}% -30% -8%)` };
    case 'Sweep Bar': return f; // drawn per line by the renderer
    case 'Cascade': return { ...f, opacity: clamp(raw * 3, 0, 1), flip: -100 * (1 - ease('back', raw)), y: -36 * k * inv, origin: '50% 100%' };
    case 'Liquid': return { ...f, opacity: fadeIn, blur: 16 * k * (1 - raw), sy: 1 + 0.9 * k * inv, sx: 1 - 0.45 * Math.min(1, k) * inv, y: 24 * k * inv, origin: '50% 100%' };
    case 'Tracking': {
      const spread = unit.i - (unit.n - 1) / 2;
      return { ...f, opacity: fadeIn, x: spread * 16 * k * inv, blur: 5 * k * (1 - raw) };
    }
    case 'Shutter': {
      const hidden = ((1 - e) * 100).toFixed(1);
      return { ...f, clip: unit.i % 2 ? `inset(${hidden}% -10% -20% -10%)` : `inset(-20% -10% ${hidden}% -10%)`, y: (unit.i % 2 ? -1 : 1) * 14 * k * inv };
    }
    case 'Decode': return { ...f, opacity: 0.55 + 0.45 * raw, glyph: GLYPHS[hash(Math.floor(t * 22), unit.i) % GLYPHS.length] };
    case 'Split Join': {
      const d = 90 * k * inv;
      return { ...f, ghost: true, layers: [
        { x: -d, y: 0, opacity: fadeIn, clip: 'inset(-30% -20% 50% -20%)', front: true },
        { x: d, y: 0, opacity: fadeIn, clip: 'inset(50% -20% -30% -20%)', front: true },
      ] };
    }
    case 'Echo Trail': return { ...f, opacity: clamp(raw * 4, 0, 1), y: vy * 40 * k * inv, x: vx * 40 * k * inv, layers: [1, 2, 3, 4].map((n) => ({
      x: vx * 34 * n * k * inv, y: vy * 34 * n * k * inv, opacity: (1 - raw ** 2) * (0.9 - n * 0.17), outline: a.accent })) };
    case 'Chroma Snap': {
      const d = 38 * k * inv * Math.cos(raw * 9);
      return { ...f, opacity: fadeIn, scale: 1 + 0.12 * k * inv, layers: [
        { x: -d, y: d * 0.25, opacity: (1 - raw) * 0.9, color: '#ff2e63' },
        { x: d, y: -d * 0.25, opacity: (1 - raw) * 0.9, color: '#19e3ff' },
      ] };
    }
    case 'Depth Build': return { ...f, opacity: fadeIn, y: 18 * k * inv, scale: 1 + (a.scale - 1) * inv, extrude: 14 * k * Math.max(0, Math.sin(raw * Math.PI * 0.85)) };
  }
  f.opacity = clamp(a.opacity + (1 - a.opacity) * raw * (spoken ? 3 : 1.6), 0, 1);
  f.scale = 1 + (a.scale - 1) * inv;
  f.x = a.x * inv;
  f.y = a.y * inv;
  f.rotate = a.rotation * inv;
  if (a.entrance === 'Slide Up' || a.entrance === 'Slide Down') {
    const dist = Math.hypot(a.x, a.y) || 60;
    f.x = vx * dist * k * inv;
    f.y = vy * dist * k * inv;
  }
  if (a.entrance === 'Blur Reveal') f.blur = 18 * k * (1 - raw);
  if (a.entrance === 'Flip') f.flip = 90 * inv;
  if (a.entrance === 'Split Reveal') f.clip = `inset(-30% ${(50 * (1 - raw)).toFixed(2)}%)`;
  return f;
}

/** Sweep Bar: a bar grows across the line, then leaves and uncovers the text. */
export function sweep(a: AnimationPreset, t: number, startAt: number) {
  const elapsed = t - startAt - a.delay;
  // On spoken cues the bar lands on the beat and immediately uncovers the word.
  const raw = clamp(elapsed / Math.max(0.01, a.duration) + (a.timing === 'spoken' && elapsed >= 0 ? .58 : 0), 0, 1);
  if (raw >= 1) return { textClip: undefined, bar: null };
  const p = ease('easeInOut', raw);
  const left = p < 0.5 ? 0 : (p - 0.5) * 200;
  const right = p < 0.5 ? p * 200 : 100;
  return { textClip: `inset(-30% ${(100 - left).toFixed(1)}% -30% -5%)`, bar: raw > 0 ? { left, width: right - left } : null };
}

/** Exits that move each word or letter separately. The rest act on the whole caption. */
export const UNIT_EXITS: Exit[] = ['Mask Drop', 'Letter Fall', 'Dissolve Up'];

export function applyExit(a: AnimationPreset, f: Frame, t: number, end: number, unit: Unit = ONE): Frame {
  if (a.exit === 'None') return f;
  const total = Math.max(0.01, a.exitDuration);
  const perUnit = UNIT_EXITS.includes(a.exit);
  const lag = perUnit && unit.n > 1 ? (unit.i / (unit.n - 1)) * 0.4 * total : 0;
  const q = clamp((t - (end - total) - lag) / (perUnit ? total * 0.6 : total), 0, 1);
  if (!q) return f;
  const e = ease('easeIn', q);
  const k = a.intensity;
  if (a.exit === 'Mask Drop') return { ...f, y: f.y + 110 * e, mask: MASK };
  if (a.exit === 'Wipe Out') return { ...f, clip: `inset(-30% -5% -30% ${(e * 105).toFixed(1)}%)` };
  if (a.exit === 'Collapse') return { ...f, sy: f.sy * (1 - e), sx: f.sx * (1 + 0.25 * k * e), opacity: f.opacity * (1 - q * q) };
  f.opacity *= 1 - q;
  if (a.exit === 'Letter Fall') { f.y += 90 * k * e; f.rotate += (unit.i % 2 ? 1 : -1) * 35 * k * e; }
  if (a.exit === 'Dissolve Up') { f.y -= 34 * k * e; f.blur += 12 * k * e; }
  const [vx, vy] = vec[a.direction];
  if (a.exit === 'Slide Out') { f.x -= vx * 80 * e * k; f.y -= vy * 80 * e * k; }
  if (a.exit === 'Zoom Out') f.scale *= 1 + 0.4 * e * k;
  if (a.exit === 'Scale Down') f.scale *= 1 - 0.5 * e * Math.min(1.8, k);
  if (a.exit === 'Blur Out') f.blur += 16 * e * k;
  return f;
}

export interface Accent { color?: string; box?: string; underline?: string; fill?: number; fillUp?: number; outline?: boolean }

/** Per-word effects. `isTarget` says whether this word is the one the preset acts on. */
export function emphasize(a: AnimationPreset, f: Frame, t: number, start: number, end: number, isTarget = true): Accent {
  if (!isTarget) return {};
  const on = t >= start && t < end;
  const since = t - start;
  const k = a.intensity;
  const keyword = a.target === 'keyword';
  const live = isTarget && (keyword ? since >= 0 : on);
  switch (a.emphasis) {
    case 'Punch':
      if (live) f.scale *= 1 + 0.28 * k * Math.sin(Math.PI * clamp(since / Math.max(0.05, a.duration), 0, 1));
      return live ? { color: a.accent } : {};
    case 'Shake':
      if (on && isTarget) { f.x += Math.sin(since * 70) * 6 * k; f.rotate += Math.sin(since * 55) * 3 * k; return { color: a.accent }; }
      return {};
    case 'Elastic':
      if (live) f.scale *= 1 + 0.2 * k * ease('elastic', clamp(since / 0.5, 0, 1));
      return {};
    case 'Keyword Swell':
      if (live) f.scale *= 1 + 0.22 * k * ease('back', clamp(since / 0.3, 0, 1));
      return {};
    case 'Lift':
      if (on && isTarget) {
        const p = ease('back', clamp(since / 0.18, 0, 1));
        f.y -= 12 * k * p; f.scale *= 1 + 0.08 * k * p; f.extrude = 8 * k * p;
        return { color: a.accent };
      }
      return {};
    case 'Viewfinder':
      f.blur += live ? 0 : 2.4 * k;
      f.opacity *= live ? 1 : .74;
      return {};
    case 'Focus Pull': {
      const p = on ? clamp(since / 0.15, 0, 1) : t >= end ? 1 - clamp((t - end) / 0.15, 0, 1) : 0;
      f.blur += 5 * k * (1 - p); f.opacity *= 0.45 + 0.55 * p; f.scale *= 1 + 0.07 * k * p;
      return {};
    }
    case 'Color Shift': return live ? { color: a.accent } : {};
    case 'Karaoke': return { color: a.accent, fill: clamp(since / Math.max(0.01, end - start), 0, 1) };
    case 'Outline Fill': return { outline: true, color: a.accent, fillUp: clamp(since / Math.max(0.01, Math.min(end - start, 0.35)), 0, 1) };
    case 'Highlight Box': return live ? { box: a.accent } : {};
    case 'Underline': return live ? { underline: a.accent } : {};
    default: return {};
  }
}

/** Emphases drawn from measured word boxes rather than on the word itself. */
export const DRAWN: Emphasis[] = ['Glide Pill', 'Marker', 'Scribble Circle', 'Scribble Underline'];

const base: Omit<AnimationPreset, 'id' | 'name'> = {
  builtIn: true, level: 'word', timing: 'spoken', category: 'Kinetic', target: 'spoken', entrance: 'Fade', emphasis: 'None', exit: 'None',
  duration: 0.3, exitDuration: 0.25, delay: 0, stagger: 0.06, easing: 'easeOut',
  scale: 1, opacity: 0, x: 0, y: 0, rotation: 0, intensity: 1, direction: 'up', accent: '#ffd84d',
};
const p = (name: string, o: Partial<AnimationPreset> = {}): AnimationPreset => ({ ...base, id: name.toLowerCase().replace(/ /g, '_'), name, ...o });
const letters: Partial<AnimationPreset> = { category: 'Letters', level: 'character', timing: 'stagger' };
const reveal: Partial<AnimationPreset> = { category: 'Reveals', timing: 'stagger' };
const mark: Partial<AnimationPreset> = { category: 'Highlights', level: 'word', timing: 'stagger', entrance: 'Fade', duration: 0.2, stagger: 0.03 };
const hand: Partial<AnimationPreset> = { category: 'Hand-drawn', timing: 'stagger', stagger: 0.05 };
const layer: Partial<AnimationPreset> = { category: 'Layered' };
const basic: Partial<AnimationPreset> = { category: 'Basics', level: 'caption', timing: 'stagger' };

export const BUILT_IN_ANIMATIONS: AnimationPreset[] = [
  p('Rise and Pop', { entrance: 'Rise and Pop', y: 44, duration: .24, scale: .12, easing: 'easeOut' }),
  p('Spoken Fade', { duration: .14, opacity: .4 }),
  p('Spoken Rise', { entrance: 'Slide Up', y: 18, duration: .19, opacity: .35 }),
  // Lockup motion, timed from the reference recordings.
  p('Word Cut', { entrance: 'Typewriter', duration: .01 }),
  p('Impact Slam', { entrance: 'Slam', duration: 0.34, exit: 'Collapse', exitDuration: 0.16 }),
  p('Card Toss', { entrance: 'Toss', duration: 0.45, exit: 'Dissolve Up' }),
  p('Jelly Drop', { entrance: 'Jelly', duration: 0.6 }),
  p('Punch In', { entrance: 'Pop', scale: 0.55, easing: 'back', duration: 0.22, emphasis: 'Punch' }),
  p('Lift Off', { entrance: 'Mask Rise', duration: 0.3, emphasis: 'Lift', accent: '#7cf0b5' }),
  p('Swell', { category: 'Kinetic', entrance: 'Pop', scale: 0.8, easing: 'back', emphasis: 'Keyword Swell', target: 'keyword', timing: 'stagger', stagger: 0.07 }),

  p('Letter Cascade', { ...letters, entrance: 'Cascade', duration: 0.45, stagger: 0.028, exit: 'Letter Fall', exitDuration: 0.4 }),
  p('Liquid Focus', { ...letters, entrance: 'Liquid', duration: 0.55, stagger: 0.025, exit: 'Dissolve Up', exitDuration: 0.4 }),
  p('Shutter Blinds', { ...letters, entrance: 'Shutter', duration: 0.38, stagger: 0.022 }),
  p('Air Kerning', { ...letters, entrance: 'Tracking', duration: 0.8, stagger: 0.008, easing: 'easeOut', exit: 'Dissolve Up', exitDuration: 0.35 }),
  p('Cipher', { ...letters, entrance: 'Decode', duration: 0.45, stagger: 0.028 }),
  p('Terminal', { ...letters, entrance: 'Cursor Type', stagger: 0.035 }),
  p('Tidal', { category: 'Letters', level: 'character', entrance: 'Pop', scale: 0.4, easing: 'back', duration: 0.2, stagger: 0.025, emphasis: 'Wave', accent: '#5ce1e6' }),

  p('Editorial Rise', { ...reveal, entrance: 'Mask Rise', duration: 0.65, stagger: 0.09, exit: 'Mask Drop', exitDuration: 0.4 }),
  p('Sweep Bar', { ...reveal, level: 'caption', entrance: 'Sweep Bar', duration: 0.7, stagger: 0.14, exit: 'Wipe Out' }),
  p('Iris Open', { ...reveal, entrance: 'Iris', duration: 0.45, stagger: 0.08 }),
  p('Seam Join', { ...reveal, category: 'Reveals', entrance: 'Split Join', duration: 0.45, stagger: 0.07, exit: 'Wipe Out' }),
  p('Focus Pull', { category: 'Reveals', timing: 'stagger', entrance: 'Blur Reveal', duration: 0.35, stagger: 0.04, emphasis: 'Focus Pull' }),

  p('Glide Pill', { ...mark, emphasis: 'Glide Pill', accent: '#6d5efc' }),
  p('Sing Along', { ...mark, emphasis: 'Karaoke' }),
  p('Outline Flood', { ...mark, emphasis: 'Outline Fill', accent: '#c8ff4d' }),
  p('Block Beat', { ...mark, emphasis: 'Highlight Box', accent: '#ff4d6d' }),

  p('Marker Swipe', { ...hand, emphasis: 'Marker', target: 'keyword', entrance: 'Pop', scale: 0.85, easing: 'back', accent: '#2f6bff', duration: 0.3 }),
  p('Circle It', { ...hand, emphasis: 'Scribble Circle', target: 'keyword', entrance: 'Mask Rise', accent: '#ff5a36', duration: 0.45 }),
  p('Underscore', { ...hand, emphasis: 'Scribble Underline', target: 'keyword', entrance: 'Fade', accent: '#ffd84d', duration: 0.4 }),
  p('Handwritten', { category: 'Hand-drawn', entrance: 'Ink Write', duration: 0.38, easing: 'linear', exit: 'Dissolve Up' }),

  p('Echo Trail', { ...layer, entrance: 'Echo Trail', duration: 0.42, accent: '#ffffff' }),
  p('Chroma Snap', { ...layer, entrance: 'Chroma Snap', duration: 0.36 }),
  p('Depth Build', { ...layer, entrance: 'Depth Build', scale: 0.82, duration: 0.6, emphasis: 'Lift' }),

  // Simple presets, kept so earlier projects look the same.
  p('Clean', { ...basic, entrance: 'None' }),
  p('Smooth Fade', { ...basic, duration: 0.45, exit: 'Fade Out', exitDuration: 0.3, easing: 'easeInOut' }),
  p('Word Pop', { ...basic, level: 'word', timing: 'spoken', entrance: 'Pop', scale: 0.5, duration: 0.22, easing: 'back' }),
  p('Bounce', { ...basic, level: 'word', entrance: 'Bounce', y: -60, duration: 0.55, easing: 'bounce' }),
  p('Punch', { ...basic, level: 'word', timing: 'spoken', entrance: 'None', emphasis: 'Punch', duration: 0.25 }),
  p('Karaoke', { ...basic, level: 'word', entrance: 'None', emphasis: 'Karaoke' }),
  p('Color Shift', { ...basic, level: 'word', emphasis: 'Color Shift', accent: '#5ce1e6' }),
  p('Typewriter', { ...basic, level: 'character', entrance: 'Typewriter', stagger: 0.035, duration: 0.01 }),
  p('Slide Up', { ...basic, entrance: 'Slide Up', y: 70, exit: 'Fade Out' }),
  p('Slide Down', { ...basic, entrance: 'Slide Down', y: 70, exit: 'Fade Out', direction: 'down' }),
  p('Stagger', { ...basic, level: 'word', entrance: 'Slide Up', y: 34, stagger: 0.09 }),
  p('Elastic', { ...basic, level: 'word', timing: 'spoken', entrance: 'Pop', emphasis: 'Elastic', scale: 0.3, duration: 0.6, easing: 'elastic' }),
  p('Shake', { ...basic, level: 'word', timing: 'spoken', emphasis: 'Shake', duration: 0.18 }),
  p('Zoom In', { ...basic, entrance: 'Zoom In', scale: 0.6, exit: 'Fade Out' }),
  p('Zoom Out', { ...basic, entrance: 'Zoom Out', scale: 1.5, exit: 'Zoom Out' }),
  p('Blur Reveal', { ...basic, level: 'word', entrance: 'Blur Reveal', duration: 0.45, stagger: 0.08, exit: 'Blur Out' }),
  p('Split Reveal', { ...basic, entrance: 'Split Reveal', opacity: 1, duration: 0.45 }),
  p('Flip', { ...basic, level: 'word', entrance: 'Flip', duration: 0.4, stagger: 0.07 }),
  p('Highlight Box', { ...basic, level: 'word', entrance: 'None', emphasis: 'Highlight Box', accent: '#e8486b' }),
  p('Minimal Underline', { ...basic, level: 'word', emphasis: 'Underline' }),

  p('Viewfinder', { ...mark, entrance: 'None', emphasis: 'Viewfinder', accent: '#9584ff' }),
  p('Rolling Label', { entrance: 'Rolling Label', duration: .32, easing: 'back' }),
  p('Tape Tear', { ...layer, entrance: 'Tape Tear', timing: 'stagger', duration: .48, accent: '#1ff6ff' }),
  p('Echo Stack', { ...layer, entrance: 'Echo Stack', timing: 'stagger', easing: 'easeInOut', duration: .53, accent: '#fff3dd' }),
  p('Whip Pan', { ...layer, entrance: 'Whip Pan', duration: .35, easing: 'back', accent: '#ff5b22' }),
  p('Ink Lens', { ...reveal, entrance: 'Ink Lens', duration: .65, stagger: .14, accent: '#ceff39' }),
  p('Split Flap', { ...letters, entrance: 'Split Flap', duration: .38, stagger: .045 }),
  p('Rubber Type', { ...letters, entrance: 'Rubber Type', duration: .49, stagger: .04 }),
  p('Arch', { ...letters, entrance: 'Arch', duration: .55, stagger: .02, easing: 'easeInOut' }),
  p('Dot Matrix', { ...letters, entrance: 'Dot Matrix', duration: .4, stagger: .035, easing: 'easeIn' }),
  p('Drop Set', { ...letters, entrance: 'Drop Set', duration: .57, stagger: .033, easing: 'bounce' }),
  p('Fold In', { ...letters, entrance: 'Fold In', duration: .4, stagger: .026, easing: 'back' }),
  p('Spring Track', { ...letters, entrance: 'Spring Track', duration: .62, stagger: .018, easing: 'back' }),
  p('Brush Accent', { ...hand, timing: 'spoken', entrance: 'Ink Write', emphasis: 'Scribble Underline', target: 'keyword', accent: '#ffcb66', duration: .34 }),
  p('Proof Mark', { ...hand, timing: 'spoken', entrance: 'Slide Up', y: 24, emphasis: 'Marker', target: 'keyword', accent: '#caff31', duration: .22 }),
  p('Marquee', { ...layer, entrance: 'Depth Build', scale: .76, emphasis: 'Punch', target: 'keyword', duration: .32, accent: '#ffda67', exit: 'Collapse' }),
  p('Satin', { entrance: 'Blur Reveal', emphasis: 'Keyword Swell', target: 'keyword', duration: .36, exit: 'Dissolve Up' }),
  p('Press Run', { entrance: 'Mask Rise', emphasis: 'Underline', accent: '#ff473b', duration: .22 }),
  p('Side Note', { ...hand, timing: 'spoken', entrance: 'Toss', emphasis: 'Scribble Circle', target: 'keyword', accent: '#45e6fb', duration: .32 }),
];

// Saved captions and individual words can still reference the original settings.
const legacyMotions = [
  p('Lockup Pop', { entrance: 'Rise and Pop', y: 20, scale: .35, duration: .2, easing: 'easeOut' }),
  p('Lockup Settle', { entrance: 'Slide Up', y: 16, duration: .17, opacity: .2 }),
  p('Mint Tracker', { category: 'Highlights', entrance: 'None', emphasis: 'Highlight Box', accent: '#82f2cd' }),
];

export function resolveMotion(presets: AnimationPreset[], id: string) {
  return presets.find(a => a.id === id) ?? legacyMotions.find(a => a.id === id);
}
