import './caption-art.css';
import { memo, useLayoutEffect, useMemo, useRef, useState, useEffect, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { fitMotion, resolveMotion } from '../lib/animation';
import type { AnimationPreset, Caption, CaptionStyle, LockupTier } from '../types';
import { applyExit, DRAWN, ease, emphasize, entranceFrame, isJoinedScript, rest, sweep, UNIT_EXITS, type Accent, type Frame } from '../lib/animation';
import { captionPage, captionPageStart, captionRows, lockupParts } from '../lib/captions';
import { keywordIds } from '../lib/keywords';
import { captionFont } from '../lib/styles';
import { templateMotion } from '../lib/templates';
import { clamp } from '../lib/util';

export const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16) || 0;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

const css = (f: Frame, k: number): CSSProperties => ({
  opacity: f.opacity,
  transform: f.x || f.y || f.scale !== 1 || f.sx !== 1 || f.sy !== 1 || f.rotate || f.flip || f.hinge || f.shear
    ? `translate(${f.x * k}px,${f.y * k}px) rotate(${f.rotate}deg) perspective(${600 * k}px) rotateX(${f.flip}deg) rotateY(${f.hinge ?? 0}deg) skewX(${f.shear ?? 0}deg) scale(${f.scale * f.sx},${f.scale * f.sy})` : undefined,
  transformOrigin: f.origin,
  filter: f.blur > 0.05 ? `blur(${f.blur * k}px)` : undefined,
  clipPath: f.clip,
});

/** Stacked shadows that read as a solid side face. */
const extrusion = (depth: number, k: number, color: string) =>
  Array.from({ length: 6 }, (_, i) => `${((depth * (i + 1)) / 6) * k}px ${((depth * (i + 1)) / 6) * k}px 0 ${color}`).join(',');

/** Word boxes in layout pixels, unaffected by transforms. */
type Box = { x: number; y: number; w: number; h: number };
const lerp = (a: Box, b: Box, p: number): Box => ({ x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p, w: a.w + (b.w - a.w) * p, h: a.h + (b.h - a.h) * p });

function useFontTick() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const on = () => setTick((n) => n + 1);
    document.fonts.addEventListener('loadingdone', on);
    return () => document.fonts.removeEventListener('loadingdone', on);
  }, []);
  return tick;
}

export interface RenderProps {
  caption: Caption;
  style: CaptionStyle;
  animations: AnimationPreset[];
  time: number;
  /** CSS pixels per composition pixel at 1080p. */
  k: number;
  maxChars: number;
  cueIndex?: number;
  selected?: boolean;
  onPointerDown?: (e: PointerEvent<HTMLDivElement>) => void;
}

const segmenter = new Intl.Segmenter();

export const CaptionView = memo(function CaptionView({ caption: source, cueIndex = 0, style: s, animations, time, k, maxChars, selected, onPointerDown }: RenderProps) {
  const pageLimit = s.layout === 'solo' ? undefined : s.pageWords;
  const firstWord = captionPageStart(source, pageLimit, time);
  // Keep glyph segmentation and layout observers stable between page changes.
  const caption = useMemo(() => captionPage(source, pageLimit, firstWord), [source, pageLimit, firstWord]);
  const treatment = s.treatment;
  const find = (id?: string) => id ? resolveMotion(animations, id) : undefined;
  const preset = templateMotion(s, find(caption.animationId) ?? find('clean') ?? animations[0]);
  const keys = keywordIds(caption, s);
  const rows = captionRows(caption, s, keys, maxChars, time);
  const balanced = s.layout === 'subtitle' && s.wrap;
  const spread = s.layout === 'spread';
  const n = caption.words.length;
  const kw = s.keyword ?? {};
  const artwork = s.hideArtwork ? undefined : treatment === 'glass' ? 'point' : s.artwork;
  // Use a real list number when supplied, keeping its timing and word controls.
  const numbered = artwork === 'point' && s.layout === 'subtitle' && n > 1 && /^\d{1,2}[.)]?$/.test(caption.words[0].text);
  const lines = numbered && s.motion && n >= 3
    ? [caption.words.slice(1, Math.ceil(n / 2)).map((_, i) => i + 1),
       caption.words.slice(Math.ceil(n / 2)).map((_, i) => i + Math.ceil(n / 2))]
    : numbered ? rows.map(row => row.filter(i => i !== 0)).filter(row => row.length) : rows;
  const { glyphs, offsets, count } = useMemo(() => {
    let count = 0;
    const offsets: number[] = [];
    const glyphs = caption.words.map(w => {
      offsets.push(count);
      const parts = isJoinedScript(w.text) ? [w.text] : Array.from(segmenter.segment(w.text), g => g.segment);
      count += parts.length;
      return parts;
    });
    return { glyphs, offsets, count };
  }, [caption.words]);
  const duration = caption.end - caption.start;
  const lineSweep = preset.entrance === 'Sweep Bar' && preset.timing !== 'spoken';
  const units = lineSweep ? lines.length : preset.timing === 'spoken' || preset.level === 'caption'
    ? 1 : preset.level === 'character' ? count : n;
  const lastStart = caption.words.at(-1)?.start ?? caption.start;
  const anim = fitMotion(preset, duration, units);
  const blockMotion = anim.timing === 'spoken' && anim.exit !== 'None'
    ? { ...anim, exitDuration: Math.min(anim.exitDuration, (caption.end - lastStart) * .24) } : anim;
  const motionFor = (i: number) => {
    const w = caption.words[i];
    const override = find(w.animationId);
    let a = override ?? anim;
    if (!override && a.builtIn && s.motion?.id === a.id && a.entrance !== 'None'
      && (treatment === 'travel' || a.id === 'lockup_pop' || (s.lockup && a.id === 'rise_and_pop'))) {
      const hero = keys.has(w.id);
      a = { ...a, entrance: hero ? 'Pop' : 'Slide Up', scale: hero ? a.scale : 1, y: hero ? 0 : a.y };
      if (treatment === 'travel') a = { ...a, duration: hero ? .14 : .15, scale: hero ? .3 : 1, y: hero ? 0 : 14 };
    }
    if (!override && a.timing !== 'spoken') return a;
    const spoken = a.timing === 'spoken';
    const length = spoken ? Math.min(caption.end, w.end) - w.start : duration;
    const units = a.level === 'character' ? (spoken ? glyphs[i].length : count) : spoken ? 1 : n;
    return fitMotion(a, length, units);
  };
  const elapsed = Math.max(0, time - caption.start);
  const betweenWords = !caption.words.some(w => w.start <= time && time < w.end);
  const progress = clamp(elapsed / Math.max(0.01, caption.end - caption.start), 0, 1);

  const textRef = useRef<HTMLDivElement>(null);
  const wordRefs = useRef(new Map<string, HTMLSpanElement>());
  const [boxes, setBoxes] = useState<Record<string, Box>>({});
  const drawn = DRAWN.includes(anim.emphasis) || caption.words.some((w) => w.animationId && DRAWN.includes(find(w.animationId)?.emphasis ?? 'None'));
  const fontTick = useFontTick();
  const layoutKey = drawn ? JSON.stringify([caption.words.map((w) => w.text), lines, s, k, maxChars, fontTick, [...keys]]) : '';
  useLayoutEffect(() => {
    if (!layoutKey) return;
    const next: Record<string, Box> = {};
    wordRefs.current.forEach((el, id) => {
      if (!el.isConnected) return;
      let x = 0, y = 0;
      for (let p: HTMLElement | null = el; p && p !== textRef.current; p = p.offsetParent as HTMLElement | null) {
        x += p.offsetLeft;
        y += p.offsetTop;
      }
      next[id] = { x, y, w: el.offsetWidth, h: el.offsetHeight };
    });
    setBoxes(next);
  }, [layoutKey]);

  const blockFrame = anim.level === 'caption' ? entranceFrame(anim, time, caption.start) : rest();
  const block = UNIT_EXITS.includes(anim.exit) ? blockFrame : applyExit(blockMotion, blockFrame, time, caption.end);
  const ink = s.finishColor ?? '#ffd84d';
  const shadows = [
    s.finish === 'relief' && extrusion(s.depth ?? 9, k, ink),
    s.finish === 'press' && `-.045em 0 0 ${ink}, .045em .02em 0 ${s.strokeColor}`,
    s.finish === 'speed' && [-3, -6, -9, -12].map(x => `${x * k}px ${-x * k}px 0 ${ink}`).join(','),
    s.shadow && `${s.shadowX * k}px ${s.shadowY * k}px ${s.shadowBlur * k}px ${s.shadowColor}`,
    s.glow && `0 0 ${s.glowBlur * k}px ${s.glowColor}`,
    s.glow && `0 0 ${s.glowBlur * 2 * k}px ${s.glowColor}`,
  ].filter(Boolean).join(',');

  const word = (i: number, tier?: LockupTier) => {
    const w = caption.words[i];
    const a = motionFor(i);
    const isKey = keys.has(w.id);
    const startAt = a.timing === 'spoken' ? w.start : caption.start + (a.level === 'character' ? offsets[i] : i) * a.stagger;
    const joined = isJoinedScript(w.text);
    const split = !joined && (a.level === 'character' || a.emphasis === 'Wave' || a.exit === 'Letter Fall');
    const face = tier ? tier.font : isKey && kw.font ? kw.font : s.fontFamily;
    const override = !!find(w.animationId);
    const unit = { i, n, keyword: isKey, fullEntrance: !override && a.builtIn && s.motion?.id === a.id
      && (treatment === 'travel' || a.entrance === 'Chroma Snap' || a.entrance === 'Whip Pan' || a.entrance === 'Tape Tear') };
    const wordSweep = (override || !lineSweep) && a.entrance === 'Sweep Bar' ? sweep(a, time, startAt) : null;
    let frame = a.level === 'word' || (a.level === 'character' && !split) || (override && a.level === 'caption')
      ? entranceFrame(a, time, startAt, unit) : rest();
    if ((!split && UNIT_EXITS.includes(a.exit)) || (override && !UNIT_EXITS.includes(a.exit))) frame = applyExit(a, frame, time, caption.end, unit);
    const isTarget = a.target === 'keyword' ? isKey : true;
    const accent: Accent = emphasize(a, frame, time, w.start, w.end, isTarget && !(betweenWords && a.emphasis === 'Viewfinder'));
    const on = time >= w.start && time < w.end;
    const terminal = artwork === 'terminal' && s.motion && a.entrance === 'Cursor Type';
    const typing = a.entrance === 'Typewriter' && (treatment === 'proof' || treatment === 'cursor' || (artwork === 'finder' && s.motion));
    const caret = (terminal || typing) && time >= startAt && time < (caption.words[i + 1]?.start ?? caption.end);
    if (treatment === 'focus' && !isKey) frame.opacity *= .4;
    if (treatment === 'viewfinder' && !on && a.emphasis === 'Viewfinder') frame.opacity *= .45 / .74;
    const fill = tier?.fill ?? s.textFill;
    const plate = (s.highlightActive && on && s.activePlate) || (!tier && isKey && kw.plate);
    const alternate = s.alternateColor && cueIndex % 2 ? s.alternateColor : s.color;

    let color = s.highlightActive ? (on ? s.activeColor : s.inactiveColor) : alternate;
    const contrast = artwork === 'ransom' && !isKey && i % 2 === 1;
    if (contrast) color = '#ffffff';
    if (tier && !(s.highlightActive && on)) color = tier.color ?? color;
    else if (isKey) color = kw.color ?? (w.highlight ? s.activeColor : color);
    if (a.emphasis === 'Glide Pill' && on && isTarget) color = s.activeColor;
    if (accent.color && accent.fill === undefined && !accent.outline) color = accent.color;
    const depth = frame.extrude ? extrusion(frame.extrude, k, s.strokeWidth ? s.strokeColor : '#00000088') : '';

    if (treatment === 'echo' && !override && s.motion?.id === a.id) {
      frame.layers = [-2, -1, 1, 2].map(row => ({
        x: 0, y: row * s.fontSize * (joined ? 1.24 : Math.abs(row) === 1 ? .69 : .53), opacity: Math.abs(row) === 2 ? .35 : .85, outline: a.accent,
      }));
    }
    const textCase = tier ? tier.textCase ?? s.textCase : (isKey && kw.textCase) || s.textCase;
    const letterNodes = (): ReactNode => glyphs[i].map((ch, j, list) => {
      const idx = offsets[i] + j;
      const at = a.timing === 'spoken' ? w.start + j * a.stagger : caption.start + idx * a.stagger;
      const u = a.entrance === 'Tracking' || a.exit === 'Letter Fall' ? { i: idx, n: count, keyword: isKey } : { i: j, n: list.length, keyword: isKey };
      let lf = a.level === 'character' ? entranceFrame(a, time, at, u) : rest();
      if (UNIT_EXITS.includes(a.exit)) lf = applyExit(a, lf, time, caption.end, u);
      if (a.emphasis === 'Wave' && on && isTarget) {
        const span = !override && s.motion?.id === a.id ? a.duration : Math.max(0.1, w.end - w.start);
        const env = Math.sin(Math.PI * clamp((time - w.start) / span, 0, 1));
        lf.y += Math.sin((time - w.start) * 14 - j * 0.8) * 16 * a.intensity * env;
      }
      if (treatment === 'arch' && count > 1) {
        const x = idx / (count - 1) * 2 - 1;
        lf.y += (x * x - .5) * s.fontSize * .35;
        lf.rotate += x * 11;
      }
      if (terminal || caret) lf.cursor = !!caret && time >= at && (j === list.length - 1 || time < at + a.stagger);
      if (a.entrance === 'Split Flap') return (
        <span key={j} className="split-flap" style={css(lf, k)}>
          <span style={{ visibility: 'hidden' }}>{ch}</span>
          <span>{lf.glyph ?? ch}</span>
          <span aria-hidden style={{ transform: `perspective(5em) rotateX(${lf.flap ?? 0}deg)` }}>{ch}</span>
        </span>
      );
      return (
        <span key={j} style={{ display: 'inline-block', position: 'relative', clipPath: lf.mask }}>
          <span style={{ display: 'inline-block', position: 'relative', ...css(lf, k) }}>
            {lf.glyph ? <><span style={{ visibility: 'hidden' }}>{ch}</span><span style={{ position: 'absolute', left: 0, right: 0, textAlign: 'center' }}>{lf.glyph}</span></> : ch}
          </span>
          {lf.cursor && <span style={{ position: 'absolute', left: '105%', top: '12%', height: '76%', width: (terminal ? .46 : .1) * s.fontSize * k, background: caret ? 'currentColor' : a.accent }} />}
        </span>
      );
    });

    const content: ReactNode = split ? letterNodes() : (frame.glyph && !joined ? w.text.replace(/./g, frame.glyph) : w.text);
    const layer = (l: NonNullable<Frame['layers']>[number], j: number) => (
      <span key={j} aria-hidden style={{ position: 'absolute', inset: 0, textAlign: 'center', opacity: l.opacity, clipPath: l.clip, transform: `translate(${l.x * k}px,${l.y * k}px) scaleY(${treatment === 'echo' && !joined ? .34 : 1})`, zIndex: l.front ? 1 : -1,
        color: l.outline ? 'transparent' : l.color ?? color, WebkitTextStroke: l.outline ? `${Math.max(1, 2.5 * k)}px ${l.outline}` : undefined, textShadow: 'none', mixBlendMode: l.color && !l.front ? 'screen' : undefined }}>{w.text}</span>
    );

    return (
      <span key={w.id} data-word={w.id} data-contrast={contrast || undefined} data-key={isKey || undefined} ref={(el) => { if (el) wordRefs.current.set(w.id, el); else wordRefs.current.delete(w.id); }}
        style={{ display: 'inline-block', position: 'relative', whiteSpace: 'pre', flexShrink: 0, clipPath: frame.mask, textTransform: textCase,
          fontFamily: joined || (!tier && face !== s.fontFamily) ? captionFont(face, w.text) : undefined, fontWeight: isKey && !tier ? kw.weight : undefined,
          letterSpacing: joined ? 'normal' : !tier && isKey && kw.letterSpacing !== undefined ? kw.letterSpacing * k : undefined,
          lineHeight: joined ? Math.max(1.38, s.lineHeight) : undefined,
          gridRow: numbered && i === 0 ? `1 / span ${lines.length}` : undefined,
          WebkitTextStroke: !tier && isKey && kw.strokeWidth !== undefined ? `${kw.strokeWidth * 2 * k}px ${kw.strokeColor ?? s.strokeColor}` : undefined,
          fontStyle: !tier && (isKey ? kw.italic ?? s.italic : s.italic) ? 'italic' : undefined, fontSize: !tier && isKey && kw.scale ? `${kw.scale}em` : undefined,
          margin: a.emphasis === 'Keyword Swell' && isKey ? `0 ${0.12 * a.intensity}em`
            : !tier && isKey && kw.plate ? '0 .11em' : undefined,
          rotate: s.tilt ? `${(i % 2 ? 1 : -1) * s.tilt}deg` : undefined }}>
        {wordSweep?.bar && <span aria-hidden style={{ position: 'absolute', top: '4%', bottom: '4%', left: wordSweep.bar.left + '%', width: wordSweep.bar.width + '%', background: a.accent }} />}
        <span data-motion data-pending={split && a.entrance !== 'None' && time < startAt || undefined} style={{ display: 'inline-block', position: 'relative', color, textShadow: depth ? [depth, shadows].filter(Boolean).join(',') : undefined, ...css(frame, k), clipPath: wordSweep?.textClip ?? frame.clip }}>
          {caret && !split && <span style={{ position: 'absolute', left: '102%', top: '12%', height: '76%', width: terminal ? '.46em' : '.08em', background: 'currentColor' }} />}
          {accent.box && <span style={{ position: 'absolute', inset: '0 -0.14em', background: accent.box, borderRadius: 8 * k, zIndex: -1 }} />}
          {plate && <span style={{ position: 'absolute', inset: '0 -0.12em', background: plate, borderRadius: treatment === 'rotate' ? '.35em' : 6 * k, zIndex: -1 }} />}
          {a.emphasis === 'Viewfinder' && isTarget && on && <span aria-hidden className="focus-corners"
            style={{ color: a.accent, transform: `scale(${1 + .18 * (1 - ease('back', clamp((time - w.start) / .14, 0, 1)))})` }} />}
          {frame.layers?.map(layer)}
          <span style={frame.ghost ? { visibility: 'hidden' } : accent.outline ? { color: 'transparent', textShadow: 'none', WebkitTextStroke: `${Math.max(1, 2.5 * k)}px ${s.color}` }
            : fill && !split ? { backgroundImage: fill, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', textShadow: 'none', padding: '0 .04em' }
            : plate ? { textShadow: 'none' } : undefined}>{content}</span>
          {accent.fill !== undefined && accent.fill > 0 && (
            <span aria-hidden style={{ position: 'absolute', inset: 0, color: accent.color, clipPath: `inset(-20% ${(1 - accent.fill) * 100}% -20% -5%)`, textShadow: 'none' }}>{w.text}</span>
          )}
          {accent.outline && !!accent.fillUp && (
            <span aria-hidden style={{ position: 'absolute', inset: 0, color: accent.color, clipPath: `inset(${(1 - accent.fillUp) * 100}% -5% -20% -5%)`, WebkitTextStroke: '0', textShadow: 'none' }}>{w.text}</span>
          )}
          {accent.underline && <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 6 * k, background: accent.underline }} />}
        </span>
      </span>
    );
  };

  /** Pill, marker and pen strokes, positioned from the measured words. */
  const marks = () => {
    const behind: ReactNode[] = [], over: ReactNode[] = [];
    const em = s.fontSize * k;
    let pillIndex = -1;
    caption.words.forEach((w, i) => {
      const a = motionFor(i);
      const box = boxes[w.id];
      if (!box || !DRAWN.includes(a.emphasis) || time < w.start) return;
      if (a.target === 'keyword' && !keys.has(w.id)) return;
      if (a.emphasis === 'Glide Pill') { pillIndex = i; return; }
      if (a.target !== 'keyword' && time >= w.end) return;
      const startAt = Math.max(w.start + (treatment === 'underline' ? a.duration : 0), a.timing === 'stagger' ? caption.start + i * a.stagger + a.duration * 0.5 : w.start);
      const p = ease('easeInOut', clamp((time - startAt) / Math.max(0.05, a.duration), 0, 1));
      if (!p) return;
      const fade = a.exit === 'None' ? clamp((caption.end - time) / 0.12, 0, 1) : clamp((caption.end - time) / a.exitDuration, 0, 1);
      const { x, y, w: bw, h } = box;
      const stroke = treatment === 'underline' ? 14 * k : Math.max(1.5, 0.085 * em * a.intensity);
      if (a.emphasis === 'Marker') {
        behind.push(<path key={w.id} data-mark="marker" opacity={fade} fill={a.accent} d={`M${x - em * 0.14},${y + h * 0.16} L${x - em * 0.14 + (bw + em * 0.28) * p},${y + h * 0.08} L${x - em * 0.18 + (bw + em * 0.28) * p},${y + h * 0.9} L${x - em * 0.1},${y + h * 0.96} Z`} />);
      } else {
        const d = a.emphasis === 'Scribble Circle'
          ? `M${x + bw * 0.12},${y + h * 0.3} C${x + bw * 0.45},${y - h * 0.16} ${x + bw * 1.1},${y} ${x + bw * 1.04},${y + h * 0.55} C${x + bw},${y + h * 1.14} ${x - bw * 0.1},${y + h * 1.12} ${x - bw * 0.07},${y + h * 0.6} C${x - bw * 0.05},${y + h * 0.18} ${x + bw * 0.4},${y - h * 0.04} ${x + bw * 0.82},${y + h * 0.1}`
          : `M${x},${y + h * 0.96} Q${x + bw * 0.5},${y + h * 0.86} ${x + bw},${y + h * 0.93} Q${x + bw * 0.6},${y + h * 0.99} ${x + bw * 0.18},${y + h * 1.1} Q${x + bw * 0.55},${y + h * 1.04} ${x + bw * 0.86},${y + h * 1.1}`;
        if (s.motion && a.emphasis === 'Scribble Circle') {
          over.push(<ellipse key={w.id} data-mark="circle" cx={x + bw / 2} cy={y + h / 2}
            rx={bw * .59} ry={h / 2 + 12 * k} fill="none" stroke={a.accent} strokeWidth={stroke}
            pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} opacity={fade} />);
          return;
        }
        over.push(<path key={w.id} data-mark="scribble" opacity={fade} d={d} fill="none" stroke={a.accent} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 2" strokeDashoffset={1 - p} />);
      }
    });
    if (pillIndex >= 0) {
      const w = caption.words[pillIndex];
      const a = motionFor(pillIndex);
      const to = boxes[w.id];
      const from = boxes[caption.words[pillIndex - 1]?.id] ?? to;
      const raw = clamp((time - w.start) / Math.max(0.06, a.duration), 0, 1);
      const b = lerp(from, to, ease('back', raw));
      const stretch = Math.sin(raw * Math.PI) * 0.1 * em * a.intensity;
      const grow = pillIndex === 0 ? ease('back', raw) : 1;
      const pw = (b.w + em * 0.3 + stretch) * grow, ph = b.h * 0.96 * grow;
      behind.push(<rect key="pill" data-mark="pill" x={b.x + b.w / 2 - pw / 2} y={b.y + b.h / 2 - ph / 2} width={Math.max(0, pw)} height={Math.max(0, ph)} rx={ph * 0.26} fill={a.accent} />);
    }
    const svg = (children: ReactNode[], z: number) => children.length > 0 && <svg aria-hidden style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', overflow: 'visible', zIndex: z, pointerEvents: 'none' }}>{children}</svg>;
    return <>{svg(behind, -1)}{svg(over, 2)}</>;
  };

  /** Lead-in, hero and trailer set as one block, sized and overlapped per tier. */
  const lockup = () => {
    const spec = s.lockup!;
    const parts = lockupParts(caption, keys);
    // Overlap and tight leading would collide Devanagari and other joined-script marks.
    const joined = caption.words.some(w => isJoinedScript(w.text));
    // A trailer tucked under the hero must not run into g, j, p, q or y.
    const descends = spec.hero.textCase !== 'uppercase' && parts.hero.some(i => /[gjpqy]/.test(caption.words[i].text));
    const compact = treatment === 'compact' && !joined && parts.tail.length > 0 && parts.tail.length <= 2;
    return (
      <div style={compact ? { display: 'grid', gridTemplateColumns: 'auto auto', alignItems: 'center', columnGap: '.16em' }
        : { display: 'flex', flexDirection: 'column' }}>
        {(['lead', 'hero', 'tail'] as const).map(role => {
          const t = spec[role];
          if (!parts[role].length) return null;
          const first = role === 'lead' || (role === 'hero' && !parts.lead.length);
          return (
            <div key={role} data-tier={role} style={{ gridColumn: compact && role === 'lead' ? '1 / -1' : undefined, display: 'flex', justifyContent: { start: 'flex-start', center: 'center', end: 'flex-end' }[t.align],
              fontFamily: captionFont(t.font), fontWeight: t.weight, fontStyle: t.italic ? 'italic' : 'normal',
              fontSize: `calc(${t.size}em * var(${role === 'hero' ? '--hero' : '--side'}, 1))`,
              letterSpacing: joined ? 'normal' : `${t.tracking}em`, lineHeight: joined ? 1.38 : t.leading ?? .92,
              marginTop: first ? 0 : `${joined ? 0 : role === 'tail' && (descends || parts.tail.length > 3) ? Math.max(.46, t.overlap ?? 0) : t.overlap ?? 0}em`, position: 'relative', zIndex: role === 'hero' ? 1 : 2,
              filter: [t.fill && `drop-shadow(0 ${4 * k}px ${10 * k}px ${s.shadowColor})`, t.glow && `drop-shadow(0 0 ${22 * k}px ${t.glow})`].filter(Boolean).join(' ') || undefined }}>
              <span data-row dir="auto" style={{ display: 'inline-flex', alignItems: 'baseline', justifyContent: 'center', columnGap: '0.22em',
                flexWrap: role === 'hero' ? 'nowrap' : 'wrap', maxWidth: role === 'hero' ? undefined : '14em' }}>
                {parts[role].map(i => word(i, t))}
              </span>
            </div>
          );
        })}
      </div>
    );
  };

  const translateY = s.anchor === 'top' ? '0' : s.anchor === 'middle' ? '-50%' : '-100%';
  const flexY = { top: 'flex-start', middle: 'center', bottom: 'flex-end' }[s.anchor];
  const justify = { left: 'flex-start', center: 'center', right: 'flex-end' }[s.align];
  const width = Math.min(s.width, 100 - 2 * s.safeMargin);
  const left = clamp(s.x - width / 2, s.safeMargin, 100 - s.safeMargin - width);
  const top = Math.max(s.safeMargin, Math.min(100 - s.safeMargin, s.y));
  const positionRef = useRef<HTMLDivElement>(null);
  // Measure the resting box, never animated glyphs. A pop or slide must not
  // change the size or anchor of the entire subtitle as the video plays.
  useLayoutEffect(() => {
    const box = positionRef.current!;
    const frame = box.parentElement!;
    const content = box.firstElementChild as HTMLElement;
    const fit = () => {
      // Size the hero word to its share of the box before fitting the whole block.
      const hero = content.querySelector<HTMLElement>('[data-tier="hero"] > [data-row]');
      if (hero && s.lockup) {
        content.style.setProperty('--hero', '1');
        content.style.setProperty('--side', '1');
        const grow = box.clientWidth * s.lockup.fit / Math.max(1, hero.offsetWidth);
        const factor = clamp(grow, .35, s.lockup.maxGrow ?? 2);
        content.style.setProperty('--hero', String(factor));
        // Small tiers follow the hero at half strength, so the contrast survives short and long words.
        content.style.setProperty('--side', String(clamp(Math.sqrt(factor), .8, 1.4)));
      }
      const height = frame.clientHeight;
      const margin = height * s.safeMargin / 100;
      const anchor = s.anchor === 'top' ? 0 : s.anchor === 'bottom' ? 1 : .5;
      // Leave the upper half clear for faces on portrait footage, even with tall vowel marks.
      const portrait = height > frame.clientWidth;
      const available = portrait && s.motion ? height * (top <= 20 ? .11 : treatment === 'sprint' ? .158 : .207)
        : portrait && hero ? height * .26 : height - margin * 2;
      const solo = treatment === 'solo-fit' && s.layout === 'solo';
      const factor = Math.min(solo ? 1.5 : 1, box.clientWidth * (solo ? .83 : 1) / Math.max(1, content.offsetWidth),
        Math.min(available, height - margin * 2) / Math.max(1, content.offsetHeight));
      const occupied = factor * content.offsetHeight;
      const desired = height * top / 100;
      const bounded = clamp(desired, margin + anchor * occupied, height - margin - (1 - anchor) * occupied);
      box.style.setProperty('--fit', String(factor));
      box.style.setProperty('--shift', (bounded - desired) + 'px');
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(content);
    observer.observe(box);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [s.anchor, s.safeMargin, top, k, fontTick, caption.words, s.fontSize, s.layout, s.lockup, treatment, s.motion, [...keys].join(), lines.flat().join()]);

  // The slab grows to the union of started words. Measure the unmoving word
  // wrappers so a pop, sweep or type-on never resizes the remaining text.
  const reveal = s.background && treatment === 'reveal' && anim.timing === 'spoken' && anim.entrance !== 'None';
  const started = reveal ? caption.words.filter(w => time >= w.start).map(w => w.id).join() : '';
  useLayoutEffect(() => {
    if (!reveal) return;
    const node = textRef.current!;
    const plate = node.parentElement!.querySelector<HTMLElement>('[data-slab]')!;
    const update = () => {
      const content = node.getBoundingClientRect();
      const scale = content.width / Math.max(1, node.offsetWidth);
      const bounds = caption.words.filter(w => time >= w.start)
        .map(w => wordRefs.current.get(w.id)?.getBoundingClientRect()).filter(b => !!b);
      if (!bounds.length || !scale) {
        plate.style.visibility = 'hidden';
        return;
      }
      plate.style.visibility = 'inherit';
      const left = Math.min(...bounds.map(b => b.left));
      const top = Math.min(...bounds.map(b => b.top));
      plate.style.left = (left - content.left) / scale + 'px';
      plate.style.top = (top - content.top) / scale + 'px';
      plate.style.width = (Math.max(...bounds.map(b => b.right)) - left) / scale + 2 * s.padding * k + 'px';
      plate.style.height = (Math.max(...bounds.map(b => b.bottom)) - top) / scale + 2 * s.padding * k + 'px';
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [started, reveal, caption.words, fontTick, k, s]);

  const waiting = s.motion && anim.entrance !== 'None' && time < caption.words[0]?.start;
  return (<>
    {artwork === 'tape' && s.motion && !waiting && (
      <div aria-hidden className="caption-viewfinder" style={{ fontSize: 48 * k, opacity: s.opacity * block.opacity }}>
        <span style={{ opacity: Math.floor(elapsed * 2) % 2 ? .35 : 1 }}>●</span> REC
      </div>
    )}
    <div ref={positionRef} style={{ position: 'absolute', left: `${left}%`, width: `${width}%`, top: `${top}%`, height: s.height ? `${s.height}%` : undefined,
      transformOrigin: `${s.align} ${s.anchor === 'middle' ? 'center' : s.anchor}`,
      transform: `translateY(calc(${translateY} + var(--shift, 0px))) scale(var(--fit, 1))`,
      display: 'flex', flexDirection: 'column', justifyContent: flexY, alignItems: justify, pointerEvents: 'none' }}>
      <div
        data-caption={caption.id}
        data-art={artwork}
        data-design={s.motion ? 'current' : undefined}
        data-treatment={treatment}
        data-joined={caption.words.some(w => isJoinedScript(w.text)) || undefined}
        data-finish={s.finish}
        onPointerDown={onPointerDown}
        style={{
          ...(artwork ? {
            '--turn': `${elapsed * 125}deg`,
            '--blink': Math.floor(elapsed * 2) % 2 ? 0.42 : 1,
            '--meter': `${Math.ceil(progress * 10) * 10}%`,
          } : {}),
          ...css(block, k),
          visibility: waiting ? 'hidden' : undefined,
          pointerEvents: onPointerDown ? 'auto' : 'none', cursor: onPointerDown ? 'move' : undefined, isolation: 'isolate',
          flexShrink: 0, minWidth: 'min-content', maxWidth: '100%', width: spread || s.fullWidth ? '100%' : undefined, padding: s.padding * k, textAlign: s.align,
          fontFamily: captionFont(s.fontFamily), fontWeight: s.fontWeight, fontSize: s.fontSize * k, letterSpacing: s.letterSpacing * k, lineHeight: s.lineHeight,
          borderBlock: s.finish === 'rules' ? `.032em solid ${ink}` : undefined,
          borderInlineStart: s.finish === 'margin' ? `${treatment === 'news' ? 12 * k + 'px' : '.095em'} solid ${ink}` : undefined,
          boxShadow: s.finish === 'plinth' ? `${s.motion ? 6 * k + 'px ' + 6 * k + 'px' : '.08em .1em'} 0 ${ink}` : undefined,
          textTransform: s.textCase, textShadow: shadows || undefined,
          WebkitTextStroke: s.strokeWidth ? `${s.strokeWidth * 2 * k}px ${s.strokeColor}` : undefined, paintOrder: 'stroke fill',
          [s.motion ? 'backgroundColor' : 'background']: s.background && !reveal ? rgba(s.backgroundColor, s.backgroundOpacity) : undefined, borderRadius: s.backgroundRadius * k,
          backdropFilter: s.background && s.backgroundBlur ? `blur(${s.backgroundBlur * k}px)` : undefined,
          outline: selected ? '1px solid rgba(255,255,255,.35)' : undefined,
        }}
      >
        {reveal && <span data-slab aria-hidden style={{ position: 'absolute', background: rgba(s.backgroundColor, s.backgroundOpacity),
          borderRadius: s.backgroundRadius * k, zIndex: -1 }} />}
        {artwork === 'equalizer' && <span aria-hidden className="soundcheck-bars">
          {Array.from({ length: 21 }, (_, i) => (
            <i key={i} style={{ height: (22 + 72 * Math.abs(Math.sin(i * 1.68 + elapsed * 6) * Math.cos(i * .2 - elapsed * 4))) + '%' }} />
          ))}
        </span>}
        <div ref={textRef} data-numbered={numbered || undefined} style={{ position: 'relative', isolation: 'isolate', opacity: s.opacity, filter: s.blur ? `blur(${s.blur * k}px)` : undefined }}>
          {drawn && marks()}
          {numbered && word(0)}
          {s.layout === 'lockup' && s.lockup ? lockup() : lines.map((ids, li) => {
            const sw = lineSweep ? sweep(anim, time, caption.start + li * anim.stagger) : null;
            // Urdu, Arabic and Hebrew read right to left, so the words of a line are laid out that way.
            const rtl = ids.some((i) => /[\u0590-\u08FF\uFB1D-\uFEFC]/.test(caption.words[i].text));
            const rowJustify = rtl && s.align !== 'center' ? (s.align === 'left' ? 'flex-end' : 'flex-start') : justify;
            return (
              <div key={li} data-line={li} style={{
                visibility: (treatment === 'blocks' || treatment === 'strips') && anim.entrance !== 'None' && time < caption.words[ids[0]].start ? 'hidden' : undefined,
                display: 'flex', justifyContent: (s.layout === 'steps' || s.layout === 'bracket') && lines.length > 1
                ? (li === 0 ? 'flex-start' : li === lines.length - 1 ? 'flex-end' : 'center') : justify }}>
                <div data-strip style={{ position: drawn ? undefined : 'relative', minWidth: 0, width: spread ? '100%' : undefined }}>
                  {/* Allow the browser to balance actual glyph widths when a cue wraps on a narrow frame. */}
                  <div dir={rtl ? 'rtl' : undefined} style={balanced
                    ? { textWrap: 'balance', clipPath: sw?.textClip }
                    : { display: 'flex', justifyContent: spread ? 'space-evenly' : rowJustify, alignItems: 'baseline', flexWrap: s.wrap && !s.rowPattern ? 'wrap' : 'nowrap', columnGap: '0.26em', clipPath: sw?.textClip }}>
                    {balanced ? ids.flatMap((id, i) => i ? [' ', word(id)] : [word(id)]) : ids.map(id => word(id))}
                  </div>
                  {sw?.bar && <span style={{ position: 'absolute', top: '4%', bottom: '4%', left: `${sw.bar.left}%`, width: `${sw.bar.width}%`, background: anim.accent }} />}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  </>);
});
