import { describe, expect, it } from 'vitest';
import type { Caption } from '../src/types';
import { BUILT_IN_ANIMATIONS, entranceFrame, fitMotion } from '../src/lib/animation';
import { withTemplate } from '../src/lib/apply';
import { applyTiming, captionRows, regroup, resizeCaption, retext, timeWords } from '../src/lib/captions';
import { toASS } from '../src/lib/formats';
import { DEFAULT_GROUPING } from '../src/lib/styles';
import { byMotion, motionScore, TEMPLATES, TEMPLATE_CATEGORIES } from '../src/lib/templates';
import { parseTime } from '../src/lib/util';

const cue = (text: string, start = 0): Caption => ({
  id: 'c' + start, start, end: start + 2, words: timeWords(text, start, start + 2),
  styleId: TEMPLATES[0].id, animationId: 'clean',
});

describe('editor regressions', () => {
  it.each(TEMPLATE_CATEGORIES)('sorts %s in both directions without moving styles between categories', category => {
    const group = TEMPLATES.filter(t => t.category === category);
    const descending = group.slice().sort(byMotion(true)).map(motionScore);
    expect(descending).toEqual(group.map(motionScore).sort((a, b) => b - a));
    expect(group.slice().sort(byMotion(false)).map(motionScore)).toEqual(descending.reverse());
  });

  it('recognizes single-word cuts and spoken highlights even without an entrance', () => {
    const score = (name: string) => motionScore(TEMPLATES.find(t => t.name === name)!);
    expect(score('Lemon Cut')).toBeGreaterThan(score('Podcast Clip'));
    expect(score('Podcast Clip')).toBeGreaterThan(score('Film Dialogue'));
    expect(score('Film Dialogue')).toBe(0);
  });

  it('restores one template without resetting a different caption on the same style', () => {
    const t = TEMPLATES[0];
    const customized = { ...t.style, fontSize: 110 };
    const other = cue('keep me', 2);
    const doc = withTemplate({ captions: [cue('reset me'), other], styles: [customized] }, t, ['c0']);
    expect(doc.captions[1]).toEqual(other);
    expect(doc.styles.find(s => s.id === other.styleId)).toEqual(customized);
    expect(doc.styles.find(s => s.id === doc.captions[0].styleId)?.fontSize).toBe(t.style.fontSize);
  });

  it('preserves word settings around an insertion and keeps positive timings', () => {
    const c = cue('first last');
    c.words[1].highlight = true;
    c.words[1].animationId = 'punch';
    const updated = retext(c, 'first two more last');
    expect(updated.words[3]).toMatchObject({ id: c.words[1].id, animationId: 'punch', highlight: true });
    expect(updated.words.every((w, i) => w.end > w.start && (!i || w.start >= updated.words[i - 1].end))).toBe(true);
    expect(retext(updated, 'first last').words[1]).toEqual(updated.words[3]);
  });

  it('does not discard custom looks or cross animation boundaries when regrouping', () => {
    const first = { ...cue('first'), styleOverride: { x: 32 } };
    const second = { ...cue('next', 2), animationId: 'punch' };
    const third = cue('last', 4);
    const result = regroup([first, second, third], DEFAULT_GROUPING);
    expect(result.map(c => c.animationId)).toEqual(['clean', 'punch', 'clean']);
    expect(result[0].styleOverride).toEqual({ x: 32 });
  });

  it('keeps words inside a heavily trimmed cue', () => {
    const c = resizeCaption(cue('a much shorter window'), 1.5, 1.75);
    expect(c.words.every(w => w.start >= 1.5 && w.end > w.start && w.end <= 1.75)).toBe(true);
    expect(parseTime('Infinity')).toBeNull();
    expect(parseTime('-5')).toBeNull();
    expect(parseTime('00:02.125')).toBe(2.125);
  });

  it('keeps the final line inside the video when minimum duration is longer', () => {
    const short = cue('last line', 2);
    const [result] = applyTiming([short], { ...DEFAULT_GROUPING, minDuration: 4 }, 4.5);
    expect(result.end).toBe(4.5);
  });

  it('respects the stack wrap switch and maximum rows', () => {
    const c = cue('the bold words here');
    const style = { ...TEMPLATES[0].style, layout: 'stack' as const };
    const keys = new Set(c.words.map(w => w.id));
    expect(captionRows(c, { ...style, wrap: false }, keys, 6, 1)).toEqual([[0, 1, 2, 3]]);
    expect(captionRows(c, style, keys, 6, 1)).toHaveLength(2);
  });

  it('finishes staggered entrances before short cues disappear', () => {
    for (const a of BUILT_IN_ANIMATIONS.filter(a => a.timing === 'stagger')) {
      const adjusted = fitMotion(a, .5, 30);
      const last = entranceFrame(adjusted, .41, 29 * adjusted.stagger);
      expect(last.opacity, a.name).toBe(1);
      expect(last.glyph, a.name).toBeUndefined();
      if (a.exit !== 'None') expect(adjusted.exitDuration).toBeLessThanOrEqual(.12);
    }
  });

  it.each([true, false])('respects italics and safe margins in styled subtitles (ASS = %s)', plus => {
    const s = { ...TEMPLATES[0].style, italic: true, align: 'left' as const, x: 0, safeMargin: 10 };
    const text = toASS([cue('example')], [s], 1000, 1000, plus);
    expect(text.split('\n').find(l => l.startsWith('Style: '))?.split(',')[8]).toBe('-1');
    expect(text).toContain('\\pos(100,');
  });
});
