/** Applying looks and motion to captions. Used for real edits and for on-video previews alike. */
import type { Caption, CaptionStyle } from '../types';
import type { Template } from './templates';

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
  // Re-applying a template restores its original look, even if the project copy was edited.
  const styles = doc.styles.some((s) => s.id === tpl.style.id) ? doc.styles.map((s) => (s.id === tpl.style.id ? structuredClone(tpl.style) : s)) : doc.styles;
  const next = withStyle({ captions: doc.captions, styles }, tpl.style, ids);
  return { styles: next.styles, captions: withAnimation(next.captions, tpl.animationId, ids) };
}
