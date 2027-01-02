import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CaptionView } from '../src/components/CaptionRenderer';
import { BUILT_IN_ANIMATIONS } from '../src/lib/animation';
import { captionPage, captionPageStart, captionRows, timeWords } from '../src/lib/captions';
import { TEMPLATES, templateMotion } from '../src/lib/templates';

const look = (name: string) => TEMPLATES.find(t => t.name === name)!;
const cue = (text: string) => ({
  id: 'cue', start: 0, end: 4, words: timeWords(text, .2, 3.8), styleId: 's', animationId: 'clean',
});

function render(name: string, text: string, time: number, cueIndex = 0) {
  const { style, animationId } = look(name);
  return renderToStaticMarkup(createElement(CaptionView, {
    caption: { ...cue(text), animationId }, style, animations: BUILT_IN_ANIMATIONS,
    k: 1, maxChars: 32, time, cueIndex,
  }));
}

describe('speech groups', () => {
  it('keeps all thirteen words in order and restores the same page on backward seeks', () => {
    const c = cue('I saw everyone come together to make something truly incredible here last night');
    const saved = structuredClone(c);
    for (const { style } of TEMPLATES) {
      const page = (time: number) => captionPage(c, style.pageWords, captionPageStart(c, style.pageWords, time));
      const pages = c.words.map(w => page(w.start)).filter((p, i, all) => !i || p.start !== all[i - 1].start);
      expect(pages.flatMap(p => p.words)).toEqual(saved.words);
      if (style.layout === 'lockup') expect(pages.every(p => p.words.length <= 5)).toBe(true);
      for (const p of pages.reverse()) {
        expect(page(p.end - .001)).toEqual(p);
        expect(page(p.start)).toEqual(p);
      }
    }
    expect(c).toEqual(saved);
    expect(captionPage(c, look('Talking Head').style.pageWords, 0)).toBe(c);
  });

  it('supports both two balanced lines and one word per line', () => {
    const rows = (name: string) => captionRows(cue('one two three'), look(name).style, new Set(), 32, 1);
    expect(rows('Block Party')).toEqual([[0, 1], [2]]);
    expect(rows('Last Call')).toEqual([[0], [1], [2]]);
  });
});

describe('template artwork and motion', () => {
  it('reserves a number column only for a real list number and draws it once', () => {
    for (const name of ['Point Card', 'Tangerine Plus']) {
      const html = render(name, '12. Make a plan', 3.9);
      expect(html).toContain('data-numbered');
      expect(html.match(/>12\.</g)).toHaveLength(1);
      expect(render(name, 'Make a plan', 3.9)).not.toContain('data-numbered');
    }
  });

  it('keeps reveal plates hidden before speech and removes the Name Slate box', () => {
    for (const name of ['Flash Frame', 'Plate', 'Red Letter']) {
      expect(render(name, 'say this', .1)).toContain('visibility:hidden');
      expect(render(name, 'say this', .3)).toContain('data-slab');
    }
    expect(render('Name Slate', 'say this', .3)).not.toContain('data-slab');
  });

  it('alternates Quick Cuts by cue order, independent of playback history', () => {
    const frame = (i: number) => render('Quick Cuts', 'go', 1, i).includes('#fdfb98');
    expect([frame(1), frame(2), frame(0), frame(1)]).toEqual([true, false, false, true]);
  });

  it('leaves custom and unrelated motions unchanged', () => {
    const { style, animationId } = look('Wide Release');
    const base = BUILT_IN_ANIMATIONS.find(a => a.id === animationId)!;
    const custom = { ...base, builtIn: false, duration: 1 };
    expect(templateMotion(style, base).entrance).toBe('Tracking');
    expect(templateMotion(style, custom)).toBe(custom);
    const other = BUILT_IN_ANIMATIONS.find(a => a.id === 'word_pop')!;
    expect(templateMotion(style, other)).toBe(other);
  });
});
