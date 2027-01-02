import { describe, expect, it } from 'vitest';
import { captionRows, lockupParts, timeWords } from '../src/lib/captions';
import { keywordIds } from '../src/lib/keywords';
import { TEMPLATES } from '../src/lib/templates';
import { BUILT_IN_ANIMATIONS } from '../src/lib/animation';
import { withTemplate } from '../src/lib/apply';
import { styleOf } from '../src/lib/styles';
import type { Caption } from '../src/types';

const cue = (text: string): Caption => ({ id: 'c', start: 0, end: 2, words: timeWords(text, 0, 2), styleId: 's', animationId: 'clean' });
const text = (c: Caption, ids: number[]) => ids.map(i => c.words[i].text).join(' ');

describe('tiered lockups', () => {
  const looks = TEMPLATES.filter(t => t.style.layout === 'lockup');

  it('keeps the saved style and native reading when upgrading just one caption', () => {
    const t = looks.find(t => t.id === 'tpl_in_my_words')!;
    const old = { ...t.style, layout: 'bracket' as const, lockup: undefined, fontFamily: 'Inter', fontSize: 49 };
    const original = { ...cue('meri kahani'), styleId: old.id };
    original.words[0].nativeText = 'मेरी';
    const saved = JSON.parse(JSON.stringify({ styles: [old], captions: [original, { ...original, id: 'other' }] }));
    const edited = withTemplate(saved, t, ['c']);
    const reopened = JSON.parse(JSON.stringify(edited));
    expect(styleOf(reopened.styles, reopened.captions[1])).toEqual(old);
    expect(styleOf(reopened.styles, reopened.captions[0]).lockup).toEqual(t.style.lockup);
    expect(reopened.captions[0].words[0].nativeText).toBe('मेरी');
  });

  it('splits a cue into lead, hero and trailer', () => {
    const c = cue('who believed in me');
    const p = lockupParts(c, new Set([c.words[1].id]));
    expect([text(c, p.lead), text(c, p.hero), text(c, p.tail)]).toEqual(['who', 'believed', 'in me']);
  });

  it('never loses or repeats a word, including Hindi and Marathi', () => {
    for (const sample of ['go', 'मेरी हिंदी कहानी', 'माझी मराठी गोष्ट', 'nobody was ever going to do it for me']) {
      const c = cue(sample);
      for (const { style } of looks) {
        expect(captionRows(c, style, keywordIds(c, style), 32, 1).flat()).toEqual(c.words.map((_, i) => i));
      }
    }
  });

  it('points at a built-in motion and gives every tier a size contrast', () => {
    expect(looks.length).toBeGreaterThanOrEqual(12);
    const motions = new Set(BUILT_IN_ANIMATIONS.map(a => a.id));
    for (const { animationId, style } of looks) {
      expect(motions).toContain(animationId);
      const { lead, hero, tail } = style.lockup!;
      expect(hero.size / Math.max(lead.size, tail.size)).toBeGreaterThan(1.7);
    }
  });
});
