import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CaptionView } from '../src/components/CaptionRenderer';
import { BUILT_IN_ANIMATIONS, resolveMotion } from '../src/lib/animation';
import { captionPage, captionPageStart, captionRows, timeWords } from '../src/lib/captions';
import { TEMPLATES, templateMotion, type Template } from '../src/lib/templates';

const look = (name: string) => TEMPLATES.find(t => t.name === name)!;
const cue = (text: string) => ({
  id: 'cue', start: 0, end: 4, words: timeWords(text, .2, 3.8), styleId: 's', animationId: 'clean',
});

function render(source: string | Pick<Template, 'style' | 'animationId'>, text: string, time: number, cueIndex = 0) {
  const { style, animationId } = typeof source === 'string' ? look(source) : source;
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
    // Older projects store the numbered artwork directly on the style.
    const savedCard = {
      animationId: 'spoken_fade',
      style: { ...look('Tangerine Plus').style, id: 'tpl_point_card', name: 'Point Card',
        treatment: undefined, artwork: 'point' as const, motion: { id: 'spoken_fade' },
        backgroundColor: '#510f26', backgroundOpacity: .82, backgroundBlur: 0, fontSize: 66 },
    };
    for (const source of [savedCard, 'Tangerine Plus']) {
      const html = render(source, '12. Make a plan', 3.9);
      expect(html).toContain('data-numbered');
      expect(html.match(/>12\.</g)).toHaveLength(1);
      expect(render(source, 'Make a plan', 3.9)).not.toContain('data-numbered');
    }
  });

  it('keeps the original motion settings for saved projects and the retained templates', () => {
    for (const [oldId, name, currentId] of [
      ['lockup_pop', 'Red Motion', 'rise_and_pop'],
      ['lockup_settle', 'Lime Light', 'spoken_rise'],
      ['mint_tracker', 'Mint Pass', 'highlight_box'],
    ]) {
      expect(BUILT_IN_ANIMATIONS.some(a => a.id === oldId)).toBe(false);
      const original = resolveMotion(BUILT_IN_ANIMATIONS, oldId)!;
      const t = look(name);
      expect(t.animationId).toBe(currentId);
      const active = templateMotion(t.style, resolveMotion(BUILT_IN_ANIMATIONS, currentId)!);
      expect(active).toMatchObject({
        entrance: original.entrance, timing: original.timing, emphasis: original.emphasis,
        y: original.y, scale: original.scale, duration: original.duration, opacity: original.opacity,
        accent: original.accent,
      });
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
