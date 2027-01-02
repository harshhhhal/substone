import type { Caption, CaptionStyle } from '../types';

const COMMON = new Set('the a an and or but to of in on for with is are was were be been it its this that these those you your our we i my me so if as at by from can will just not no do does did have has had here there what when how who why very really than then them they he she his her am um uh every about into'.split(' '));
const bare = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');

/** Hand-marked words win over automatic emphasis. */
export function keywordIds(c: Caption, s: CaptionStyle): Set<string> {
  const marked = c.words.filter((w) => w.highlight);
  if (marked.length) return new Set(marked.map((w) => w.id));
  if (!s.autoKeyword) return new Set();
  const ending = s.keyword?.endingWords;
  if (ending !== undefined) {
    const count = ending || Math.min(3, Math.floor(c.words.length / 2));
    return new Set(c.words.slice(Math.max(0, c.words.length - count)).map(w => w.id));
  }
  let best: { id: string; score: number } | null = null;
  for (const w of c.words) {
    const b = bare(w.nativeText ?? w.devanagari ?? w.text);
    if (!b || COMMON.has(b)) continue;
    const score = b.length + (/\d/.test(b) ? 6 : 0);
    if (!best || score > best.score) best = { id: w.id, score };
  }
  return new Set(best ? [best.id] : c.words.length ? [c.words[c.words.length - 1].id] : []);
}
