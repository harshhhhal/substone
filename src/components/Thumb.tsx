/** A live miniature of a look: the same renderer as the video, so what you see is what applies. */
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { AnimationPreset, Caption, CaptionStyle } from '../types';
import { timeWords } from '../lib/captions';
import { useAnimations } from '../store/app';
import { CaptionView } from './CaptionRenderer';

const LOOP = 2.8;
const POSE = 1.7;

export function useLoop(run: boolean) {
  const [t, setT] = useState(POSE);
  useEffect(() => {
    if (!run) return;
    const t0 = performance.now();
    let last = 0;
    // 30 frames a second is plenty for a card and leaves room for the video.
    let raf = requestAnimationFrame(function tick(now) { if (now - last > 32) { last = now; setT(((now - t0) / 1000) % LOOP); } raf = requestAnimationFrame(tick); });
    return () => cancelAnimationFrame(raf);
  }, [run]);
  return run ? t : POSE;
}

export const Thumb = memo(function Thumb({ style, anim, text, play, className = 'h-[76px]' }: { style: CaptionStyle; anim: AnimationPreset; text: string; play?: boolean; className?: string }) {
  const animations = useAnimations();
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [fit, setFit] = useState(1);
  const [still] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [hover, setHover] = useState(false);
  // Never freeze an idle thumbnail in the middle of its entrance or exit.
  const running = !still && (play ?? hover);
  const time = useLoop(running);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(ref.current!);
    return () => ro.disconnect();
  }, []);
  const [caption] = useState<Caption>(() => ({ id: 'thumb', start: 0, end: 2.6, words: timeWords(text, 0.1, 1.9), styleId: style.id, animationId: anim.id }));
  // Shrink tall looks so every line is visible. offsetHeight ignores the animation's transforms.
  const subtitle = style.layout === 'subtitle';
  const k = (size.w / (style.artwork ? 680 : 620)) * fit;
  const y = subtitle ? Math.min(91, Math.max(9, style.y)) : 50;
  useLayoutEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>('[data-caption]');
    const space = !subtitle ? 1 : style.anchor === 'bottom' ? y / 100 : style.anchor === 'top' ? 1 - y / 100 : Math.min(y, 100 - y) / 50;
    if (el && size.h && el.offsetHeight > size.h * space * .94) setFit((f) => f * Math.max(0.6, (size.h * space * .9) / el.offsetHeight));
  });
  useEffect(() => {
    setFit(1);
    let alive = true;
    void document.fonts.ready.then(() => alive && setFit(1));
    return () => { alive = false; };
  }, [style, size.w, size.h]);
  return (
    <div ref={ref} data-subtitle={subtitle ? style.anchor : undefined} className={`relative overflow-hidden rounded-lg bg-black ${className}`} onPointerEnter={e => setHover(e.pointerType !== 'touch')} onPointerLeave={() => setHover(false)}>
      {size.w > 0 && <CaptionView
        caption={{ ...caption, animationId: anim.id }}
        style={{ ...style, x: 50, y, anchor: subtitle ? style.anchor : 'middle', width: style.artwork || subtitle ? 89 : 96, height: 0, safeMargin: 0, padding: style.artwork ? style.padding : Math.min(style.padding, 12), fontSize: Math.min(style.fontSize, 92), maxLines: 2 }}
        animations={[running ? anim : { ...anim, entrance: 'None', exit: 'None' }, ...animations]} time={time} k={k} maxChars={subtitle ? 32 : 14} />}
    </div>
  );
});
