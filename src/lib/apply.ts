/** Applying looks and motion to captions. Used for real edits and for on-video previews alike. */
import type { Caption, CaptionStyle } from '../types';
import type { Template } from './templates';
import { uid } from './util';

type Target = string[] | 'all';
const hit = (ids: Target, c: Caption) => ids === 'all' || ids.includes(c.id);
const clearWords = (c: Caption) => c.words.map(({ animationId: _, ...w }) => w);

export function withAnimation(captions: Caption[], animationId: string, ids: Target): Caption[] {
  return captions.map((c) => (hit(ids, c) ? { ...c, animationId, words: clearWords(c) } : c));
}

export function withWordAnimation(captions: Caption[], animationId: string, wordIds: string[]): Caption[] {
  return captions.map((c) => ({ ...c, words: c.words.map((w) => (wordIds.includes(w.id) ? { ...w, animationId } : w)) }));
}

export function withStyle(doc: { captions: Caption[]; styles: CaptionStyle[] }, style: CaptionStyle, ids: Target) {
  return {
    styles: doc.styles.some((s) => s.id === style.id) ? doc.styles : [...doc.styles, structuredClone(style)],
    captions: doc.captions.map((c) => (hit(ids, c) ? { ...c, styleId: style.id, styleOverride: undefined } : c)),
  };
}

export function withTemplate(doc: { captions: Caption[]; styles: CaptionStyle[] }, tpl: Template, ids: Target) {
  // Retain a customized shared style for every caption outside the selection.
  const existing = doc.styles.find(s => s.id === tpl.id);
  const shared = existing && ids !== 'all' && doc.captions.some(c => c.styleId === tpl.id && !hit(ids, c));
  const fork = shared && JSON.stringify(existing) !== JSON.stringify(tpl.style);
  const style = fork ? { ...tpl.style, id: uid(tpl.id) } : tpl.style;
  const styles = existing && !shared ? doc.styles.map(s => s.id === tpl.id ? structuredClone(style) : s) : doc.styles;
  const next = withStyle({ captions: doc.captions, styles }, style, ids);
  return { styles: next.styles, captions: withAnimation(next.captions, tpl.animationId, ids) };
}
