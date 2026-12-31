import './caption-art.css';
import { memo, useLayoutEffect, useRef, useState, useEffect, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import type { AnimationPreset, Caption, CaptionStyle } from '../types';
import { applyExit, DRAWN, ease, emphasize, entranceFrame, isJoinedScript, rest, sweep, UNIT_EXITS, type Accent, type Frame } from '../lib/animation';
import { breakLines } from '../lib/captions';
import { keywordIds } from '../lib/keywords';
import { FONT_FALLBACK } from '../lib/styles';
import { clamp } from '../lib/util';

export const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16) || 0;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

const css = (f: Frame, k: number): CSSProperties => ({
  opacity: f.opacity,
  transform: f.x || f.y || f.scale !== 1 || f.sx !== 1 || f.sy !== 1 || f.rotate || f.flip
    ? `translate(${f.x * k}px,${f.y * k}px) rotate(${f.rotate}deg) perspective(${600 * k}px) rotateX(${f.flip}deg) scale(${f.scale * f.sx},${f.scale * f.sy})` : undefined,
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
  selected?: boolean;
  onPointerDown?: (e: PointerEvent<HTMLDivElement>) => void;
}

/** Group words into rows. Stacked layouts give each keyword a row of its own. */
function rows(c: Caption, s: CaptionStyle, keys: Set<string>, maxChars: number): number[][] {
  const all = c.words.map((_, i) => i);
  if (s.layout === 'stack') {
    const out: number[][] = [];
    let run: number[] = [];
    for (const i of all) {
      if (keys.has(c.words[i].id)) { if (run.length) out.push(run); out.push([i]); run = []; }
      else { run.push(i); if (run.length === 3) { out.push(run); run = []; } }
    }
    if (run.length) out.push(run);
    return out;
  }
  if (!s.wrap) return [all];
  const starts = breakLines(c.words.map((w) => w.text), maxChars, s.maxLines);
  return starts.map((from, i) => all.slice(from, starts[i + 1]));
}

export const CaptionView = memo(function CaptionView({ caption, style: s, animations, time, k, maxChars, selected, onPointerDown }: RenderProps) {
  const find = (id?: string) => animations.find((a) => a.id === id);
  const anim = find(caption.animationId) ?? find('clean') ?? animations[0];
  const keys = keywordIds(caption, s);
  const lines = rows(caption, s, keys, maxChars);
  const balanced = s.layout === 'subtitle' && s.wrap;
  const n = caption.words.length;
  const kw = s.keyword ?? {};
  const artwork = s.hideArtwork ? undefined : s.artwork;
  const elapsed = Math.max(0, time - caption.start);
  const progress = clamp(elapsed / Math.max(0.01, caption.end - caption.start), 0, 1);

  const textRef = useRef<HTMLDivElement>(null);
  const wordRefs = useRef(new Map<string, HTMLSpanElement>());
  const [boxes, setBoxes] = useState<Record<string, Box>>({});
  const drawn = DRAWN.includes(anim.emphasis) || caption.words.some((w) => w.animationId && DRAWN.includes(find(w.animationId)?.emphasis ?? 'None'));
  const fontTick = useFontTick();
  const layoutKey = drawn ? JSON.stringify([caption.words.map((w) => w.text), s, k, maxChars, fontTick, [...keys]]) : '';
  useLayoutEffect(() => {
    if (!layoutKey) return;
    const next: Record<string, Box> = {};
    wordRefs.current.forEach((el, id) => { if (el.isConnected) next[id] = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }; });
    setBoxes(next);
  }, [layoutKey]);

  const blockFrame = anim.level === 'caption' ? entranceFrame(anim, time, caption.start) : rest();
  const block = UNIT_EXITS.includes(anim.exit) ? blockFrame : applyExit(anim, blockFrame, time, caption.end);
  const shadows = [
    s.shadow && `${s.shadowX * k}px ${s.shadowY * k}px ${s.shadowBlur * k}px ${s.shadowColor}`,
    s.glow && `0 0 ${s.glowBlur * k}px ${s.glowColor}`,
    s.glow && `0 0 ${s.glowBlur * 2 * k}px ${s.glowColor}`,
  ].filter(Boolean).join(',');
  const letterCount = caption.words.reduce((t, w) => t + w.text.length, 0);
  let letter = 0;

  const word = (i: number) => {
    const w = caption.words[i];
    const a = find(w.animationId) ?? anim;
    const isKey = keys.has(w.id);
    const startAt = a.timing === 'spoken' ? w.start : caption.start + i * a.stagger;
    const joined = isJoinedScript(w.text);
    const split = !joined && (a.level === 'character' || a.emphasis === 'Wave' || a.exit === 'Letter Fall');
    const unit = { i, n };
    let frame = a.level === 'word' || (a.level === 'character' && !split) ? entranceFrame(a, time, startAt, unit) : rest();
    if (!split && UNIT_EXITS.includes(a.exit)) frame = applyExit(a, frame, time, caption.end, unit);
    const isTarget = a.target === 'keyword' ? isKey : true;
    const accent: Accent = emphasize(a, frame, time, w.start, w.end, isTarget);
    const on = time >= w.start && time < w.end;

    let color = s.highlightActive ? (on ? s.activeColor : s.inactiveColor) : s.color;
    const contrast = artwork === 'ransom' && !isKey && i % 2 === 1;
    if (contrast) color = '#ffffff';
    if (isKey) color = kw.color ?? (w.highlight ? s.activeColor : color);
    if (a.emphasis === 'Glide Pill' && on) color = s.activeColor;
    if (accent.color && accent.fill === undefined && !accent.outline) color = accent.color;
    const depth = frame.extrude ? extrusion(frame.extrude, k, s.strokeWidth ? s.strokeColor : '#00000088') : '';

    const textCase = (isKey && kw.textCase) || s.textCase;
    const letterNodes = (): ReactNode => Array.from(new Intl.Segmenter().segment(w.text), (g) => g.segment).map((ch, j, list) => {
      const idx = letter++;
      const at = a.timing === 'spoken' ? w.start + j * a.stagger : caption.start + idx * a.stagger;
      const u = { i: a.entrance === 'Tracking' ? idx : a.exit === 'Letter Fall' ? idx : j, n: a.entrance === 'Tracking' || a.exit === 'Letter Fall' ? letterCount : list.length };
      let lf = a.level === 'character' ? entranceFrame(a, time, at, u) : rest();
      if (UNIT_EXITS.includes(a.exit)) lf = applyExit(a, lf, time, caption.end, u);
      if (a.emphasis === 'Wave' && on) {
        const env = Math.sin(Math.PI * clamp((time - w.start) / Math.max(0.1, w.end - w.start), 0, 1));
        lf.y += Math.sin((time - w.start) * 14 - j * 0.8) * 16 * a.intensity * env;
      }
      return (
        <span key={j} style={{ display: 'inline-block', position: 'relative', clipPath: lf.mask }}>
          <span style={{ display: 'inline-block', position: 'relative', ...css(lf, k) }}>
            {lf.glyph ? <><span style={{ visibility: 'hidden' }}>{ch}</span><span style={{ position: 'absolute', left: 0, right: 0, textAlign: 'center' }}>{lf.glyph}</span></> : ch}
          </span>
          {lf.cursor && <span style={{ position: 'absolute', left: '105%', top: '12%', height: '76%', width: 0.1 * s.fontSize * k, background: a.accent }} />}
        </span>
      );
    });

    const content: ReactNode = split ? letterNodes() : (frame.glyph && !joined ? w.text.replace(/./g, frame.glyph) : w.text);
    const layer = (l: NonNullable<Frame['layers']>[number], j: number) => (
      <span key={j} aria-hidden style={{ position: 'absolute', inset: 0, textAlign: 'center', opacity: l.opacity, clipPath: l.clip, transform: `translate(${l.x * k}px,${l.y * k}px)`, zIndex: l.front ? 1 : -1,
        color: l.outline ? 'transparent' : l.color ?? color, WebkitTextStroke: l.outline ? `${Math.max(1, 2.5 * k)}px ${l.outline}` : undefined, textShadow: 'none', mixBlendMode: l.color ? 'screen' : undefined }}>{w.text}</span>
    );

    return (
      <span key={w.id} data-word={w.id} data-contrast={contrast || undefined} data-key={isKey || undefined} ref={(el) => { if (el) wordRefs.current.set(w.id, el); else wordRefs.current.delete(w.id); }}
        style={{ display: 'inline-block', position: 'relative', whiteSpace: balanced ? 'pre-wrap' : 'pre', maxWidth: balanced ? '100%' : undefined, overflowWrap: balanced ? 'anywhere' : undefined, clipPath: frame.mask, textTransform: textCase,
          fontFamily: isKey && kw.font ? `"${kw.font}",${FONT_FALLBACK}` : undefined, fontWeight: isKey ? kw.weight : undefined,
          fontStyle: isKey && kw.italic ? 'italic' : undefined, fontSize: isKey && kw.scale ? `${kw.scale}em` : undefined,
          margin: a.emphasis === 'Keyword Swell' && isKey ? `0 ${0.12 * a.intensity}em` : undefined,
          rotate: s.tilt ? `${(i % 2 ? 1 : -1) * s.tilt}deg` : undefined }}>
        <span data-motion style={{ display: 'inline-block', position: 'relative', color, textShadow: depth ? [depth, shadows].filter(Boolean).join(',') : undefined, ...css(frame, k) }}>
          {accent.box && <span style={{ position: 'absolute', inset: '0 -0.14em', background: accent.box, borderRadius: 8 * k, zIndex: -1 }} />}
          {isKey && kw.plate && <span style={{ position: 'absolute', inset: '0 -0.14em', background: kw.plate, borderRadius: 6 * k, zIndex: -1 }} />}
          {frame.layers?.map(layer)}
          <span style={frame.ghost ? { visibility: 'hidden' } : accent.outline ? { color: 'transparent', textShadow: 'none', WebkitTextStroke: `${Math.max(1, 2.5 * k)}px ${s.color}` } : undefined}>{content}</span>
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
      const a = find(w.animationId) ?? anim;
      const box = boxes[w.id];
      if (!box || !DRAWN.includes(a.emphasis) || time < w.start) return;
      if (a.emphasis === 'Glide Pill') { pillIndex = i; return; }
      if (a.target === 'keyword' ? !keys.has(w.id) : time >= w.end) return;
      const startAt = Math.max(w.start, a.timing === 'stagger' ? caption.start + i * a.stagger + a.duration * 0.5 : w.start);
      const p = ease('easeInOut', clamp((time - startAt) / Math.max(0.05, a.duration), 0, 1));
      if (!p) return;
      const fade = a.exit === 'None' ? clamp((caption.end - time) / 0.12, 0, 1) : clamp((caption.end - time) / a.exitDuration, 0, 1);
      const { x, y, w: bw, h } = box;
      const stroke = Math.max(1.5, 0.085 * em * a.intensity);
      if (a.emphasis === 'Marker') {
        behind.push(<path key={w.id} data-mark="marker" opacity={fade} fill={a.accent} d={`M${x - em * 0.14},${y + h * 0.16} L${x - em * 0.14 + (bw + em * 0.28) * p},${y + h * 0.08} L${x - em * 0.18 + (bw + em * 0.28) * p},${y + h * 0.9} L${x - em * 0.1},${y + h * 0.96} Z`} />);
      } else {
        const d = a.emphasis === 'Scribble Circle'
          ? `M${x + bw * 0.12},${y + h * 0.3} C${x + bw * 0.45},${y - h * 0.16} ${x + bw * 1.1},${y} ${x + bw * 1.04},${y + h * 0.55} C${x + bw},${y + h * 1.14} ${x - bw * 0.1},${y + h * 1.12} ${x - bw * 0.07},${y + h * 0.6} C${x - bw * 0.05},${y + h * 0.18} ${x + bw * 0.4},${y - h * 0.04} ${x + bw * 0.82},${y + h * 0.1}`
          : `M${x},${y + h * 0.96} Q${x + bw * 0.5},${y + h * 0.86} ${x + bw},${y + h * 0.93} Q${x + bw * 0.6},${y + h * 0.99} ${x + bw * 0.18},${y + h * 1.1} Q${x + bw * 0.55},${y + h * 1.04} ${x + bw * 0.86},${y + h * 1.1}`;
        over.push(<path key={w.id} data-mark="scribble" opacity={fade} d={d} fill="none" stroke={a.accent} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 2" strokeDashoffset={1 - p} />);
      }
    });
    if (pillIndex >= 0) {
      const w = caption.words[pillIndex];
      const a = find(w.animationId) ?? anim;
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

  const translateY = s.anchor === 'top' ? '0' : s.anchor === 'middle' ? '-50%' : '-100%';
  const flexY = { top: 'flex-start', middle: 'center', bottom: 'flex-end' }[s.anchor];
  const justify = { left: 'flex-start', center: 'center', right: 'flex-end' }[s.align];
  const left = Math.max(s.safeMargin, Math.min(100 - s.safeMargin - s.width, s.x - s.width / 2));
  const top = Math.max(s.safeMargin, Math.min(100 - s.safeMargin, s.y));

  return (
    <div style={{ position: 'absolute', left: `${left}%`, width: `${s.width}%`, top: `${top}%`, height: s.height ? `${s.height}%` : undefined, transform: `translateY(${translateY})`, display: 'flex', flexDirection: 'column', justifyContent: flexY, alignItems: justify, pointerEvents: 'none' }}>
      <div
        data-caption={caption.id}
        data-art={artwork}
        onPointerDown={onPointerDown}
        style={{
          ...(artwork ? {
            '--turn': `${elapsed * 125}deg`,
            '--blink': Math.floor(elapsed * 2) % 2 ? 0.42 : 1,
            '--meter': `${Math.ceil(progress * 10) * 10}%`,
          } : {}),
          ...css(block, k), pointerEvents: onPointerDown ? 'auto' : 'none', cursor: onPointerDown ? 'move' : undefined, isolation: 'isolate',
          maxWidth: '100%', padding: s.padding * k, textAlign: s.align,
          fontFamily: `"${s.fontFamily}",${FONT_FALLBACK}`, fontWeight: s.fontWeight, fontSize: s.fontSize * k, letterSpacing: s.letterSpacing * k, lineHeight: s.lineHeight,
          textTransform: s.textCase, textShadow: shadows || undefined,
          WebkitTextStroke: s.strokeWidth ? `${s.strokeWidth * 2 * k}px ${s.strokeColor}` : undefined, paintOrder: 'stroke fill',
          background: s.background ? rgba(s.backgroundColor, s.backgroundOpacity) : undefined, borderRadius: s.backgroundRadius * k,
          backdropFilter: s.background && s.backgroundBlur ? `blur(${s.backgroundBlur * k}px)` : undefined,
          outline: selected ? '1px solid rgba(255,255,255,.35)' : undefined,
        }}
      >
        {artwork === 'equalizer' && <span aria-hidden className="soundcheck-bars">
          {Array.from({ length: 21 }, (_, i) => (
            <i key={i} style={{ height: (22 + 72 * Math.abs(Math.sin(i * 1.68 + elapsed * 6) * Math.cos(i * .2 - elapsed * 4))) + '%' }} />
          ))}
        </span>}
        <div ref={textRef} style={{ position: 'relative', isolation: 'isolate', opacity: s.opacity, filter: s.blur ? `blur(${s.blur * k}px)` : undefined }}>
          {drawn && marks()}
          {lines.map((ids, li) => {
            const sw = anim.entrance === 'Sweep Bar' ? sweep(anim, time, caption.start + li * anim.stagger) : null;
            // Urdu, Arabic and Hebrew read right to left, so the words of a line are laid out that way.
            const rtl = ids.some((i) => /[\u0590-\u08FF\uFB1D-\uFEFC]/.test(caption.words[i].text));
            const rowJustify = rtl && s.align !== 'center' ? (s.align === 'left' ? 'flex-end' : 'flex-start') : justify;
            return (
              <div key={li} style={{ display: 'flex', justifyContent: justify }}>
                <div style={{ position: drawn ? undefined : 'relative', minWidth: 0 }}>
                  {/* Allow the browser to balance actual glyph widths when a cue wraps on a narrow frame. */}
                  <div dir={rtl ? 'rtl' : undefined} style={balanced
                    ? { textWrap: 'balance', clipPath: sw?.textClip }
                    : { display: 'flex', justifyContent: rowJustify, alignItems: 'baseline', flexWrap: s.wrap ? 'wrap' : 'nowrap', columnGap: '0.26em', clipPath: sw?.textClip }}>
                    {balanced ? ids.flatMap((id, i) => i ? [' ', word(id)] : [word(id)]) : ids.map(word)}
                  </div>
                  {sw?.bar && <span style={{ position: 'absolute', top: '4%', bottom: '4%', left: `${sw.bar.left}%`, width: `${sw.bar.width}%`, background: anim.accent }} />}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});
