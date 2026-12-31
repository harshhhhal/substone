/** A live miniature of a look: the same renderer as the video, so what you see is what applies. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { AnimationPreset, Caption, CaptionStyle } from '../types';
import { timeWords } from '../lib/captions';
import { useAnimations } from '../store/app';
import { CaptionView } from './CaptionRenderer';

const LOOP = 2.8;
const POSE = 1.55;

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

export function Thumb({ style, anim, text, play, className = 'h-[76px]' }: { style: CaptionStyle; anim: AnimationPreset; text: string; play?: boolean; className?: string }) {
  const animations = useAnimations();
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [fit, setFit] = useState(1);
  const [inView, setInView] = useState(false);
  const [still] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [hover, setHover] = useState(false);
  // Cards on screen play by themselves. With reduced motion they play only when pointed at.
  const time = useLoop(play ?? (hover || (inView && !still)));
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting));
    io.observe(ref.current!);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(ref.current!);
    return () => ro.disconnect();
  }, []);
  const [caption] = useState<Caption>(() => ({ id: 'thumb', start: 0, end: 2.6, words: timeWords(text, 0.1, 1.9), styleId: style.id, animationId: anim.id }));
  // Shrink tall looks so every line is visible. offsetHeight ignores the animation's transforms.
  const k = (size.w / 620) * fit;
  useLayoutEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>('[data-caption]');
    if (el && size.h && el.offsetHeight > size.h * 0.94) setFit((f) => f * Math.max(0.6, (size.h * 0.9) / el.offsetHeight));
  });
  useEffect(() => {
    setFit(1);
    let alive = true;
    void document.fonts.ready.then(() => alive && setFit(1));
    return () => { alive = false; };
  }, [style, size.w]);
  return (
    <div ref={ref} className={`relative overflow-hidden rounded-lg bg-black ${className}`} onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)}>
      {size.w > 0 && <CaptionView
        caption={{ ...caption, animationId: anim.id }}
        style={{ ...style, x: 50, y: 50, anchor: 'middle', width: 96, height: 0, safeMargin: 0, padding: Math.min(style.padding, 12), fontSize: Math.min(style.fontSize, 92), maxLines: 2 }}
        animations={[anim, ...animations]} time={time} k={k} maxChars={14} />}
    </div>
  );
}
