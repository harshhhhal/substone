import { describe, expect, it } from 'vitest';
import { applyTiming, breakLines, captionText, mergeCaptions, regroup, retext, searchReplace, splitCaption, timeWords } from '../src/lib/captions';
import { assColor, parseSubtitles, toASS, toSRT, toVTT } from '../src/lib/formats';
import { applyExit, BUILT_IN_ANIMATIONS, ease, EASINGS, ENTRANCES, entranceFrame, EXITS } from '../src/lib/animation';
import { TEMPLATES } from '../src/lib/templates';
import { withTemplate } from '../src/lib/apply';
import { keywordIds } from '../src/lib/keywords';
import { BUILT_IN_STYLES, DEFAULT_GROUPING } from '../src/lib/styles';
import { suggest } from '../src/lib/suggestions';
import type { Caption } from '../src/types';
import { captionRows, shiftSpeech } from '../src/lib/captions';

const cap = (text: string, start: number, end: number, id = 'c1'): Caption => ({ id, start, end, words: timeWords(text, start, end), styleId: 'bold_white', animationId: 'word_pop' });

describe('captions', () => {
  it('groups the ending phrase and lets adjacent hand-picked words replace it', () => {
    const c = cap('we took the long way home', 0, 3);
    const style = TEMPLATES.find(t => t.name === 'Tangerine')!.style;
    expect(captionRows(c, style, keywordIds(c, style), 32, 0)).toEqual([[0, 1, 2], [3, 4, 5]]);
    expect(keywordIds(c, { ...style, autoKeyword: false }).size).toBe(0);
    expect(keywordIds(cap('hello', 0, 1), style).size).toBe(0);
    expect([...keywordIds(c, { ...style, keyword: { endingWords: 2 } })]).toEqual(c.words.slice(-2).map(w => w.id));
    c.words[2].highlight = c.words[3].highlight = true;
    const keys = keywordIds(c, style);
    for (const layout of ['phrase', 'bracket'] as const) {
      expect(captionRows(c, { ...style, layout }, keys, 32, 2)).toEqual([[0, 1], [2, 3], [4, 5]]);
      expect(captionRows(c, { ...style, layout, maxLines: 1 }, keys, 32, 0)).toEqual([[0, 1, 2, 3, 4, 5]]);
    }
  });

  it('rises on normal words and pops only the emphasized words on their own beats', () => {
    const a = BUILT_IN_ANIMATIONS.find(preset => preset.id === 'rise_and_pop')!;
    const key = { i: 1, n: 2, keyword: true };
    expect(entranceFrame(a, .99, 1, key).opacity).toBe(0);
    expect(entranceFrame(a, 1, 1).y).toBeGreaterThan(0);
    expect(entranceFrame(a, 1, 1, key).scale).toBeLessThan(1);
    expect(entranceFrame(a, 1, 1, key).y).toBe(0);
    expect(entranceFrame(a, 1 + a.duration, 1, key).scale).toBe(1);
  });

  it('selects the spoken word by time, including pauses and reverse seeks', () => {
    const c = cap('one two six', 0, 3);
    c.words[0].end = .7;
    const style = TEMPLATES.find(t => t.name === 'Quick Cuts')!.style;
    const at = (time: number) => captionRows(c, style, new Set(), 32, time);
    expect(at(2.6)).toEqual([[2]]);
    expect(at(.9)).toEqual([[0]]);
    expect(at(1)).toEqual([[1]]);
    expect(captionRows({ ...c, words: [] }, style, new Set(), 32, 0)).toEqual([]);
    expect(toSRT([c])).toContain('one two six');
  });

  it('keeps word order and respects line limits across creator layouts', () => {
    const c = cap('one two three four five', 0, 3);
    const keys = new Set([c.words[2].id]);
    const rows = (layout: 'pairs' | 'steps' | 'spread', maxLines = 3) =>
      captionRows(c, { ...BUILT_IN_STYLES[0], layout, maxLines }, keys, 32, 1);
    expect(rows('pairs')).toEqual([[0, 1], [2, 3], [4]]);
    expect(rows('spread')).toEqual([[0, 1, 2, 3], [4]]);
    expect(rows('steps')).toEqual([[0, 1], [2], [3, 4]]);
    for (const layout of ['pairs', 'spread', 'steps'] as const) {
      expect(rows(layout, 2).length).toBeLessThanOrEqual(2);
      expect(rows(layout, 2).flat()).toEqual([0, 1, 2, 3, 4]);
    }
  });
  it('shifts every word and exported cue even when speech starts at zero', () => {
    const original = [cap('one two', 0, 1), cap('three', 1.2, 2, 'c2')];
    const shifted = shiftSpeech(original, -0.05, 2)!;
    expect(shifted[0].start).toBe(0);
    expect(shifted[0].words[0].end).toBe(0.45);
    expect(shifted[0].words[1].start).toBe(0.45);
    expect(toSRT(shifted)).toContain('00:00:01,150 --> 00:00:01,950');
    expect(original[0].end).toBe(1);
    expect(shiftSpeech(original, 0.05, 2)![1].end).toBe(2);
    expect(shiftSpeech(original, -0.5, 2)).toBeNull();
    expect(shiftSpeech(original, 0.8, 2)).toBeNull();
  });
  it('times words inside the range', () => {
    const w = timeWords('This is my new project', 1.2, 2.85);
    expect(w).toHaveLength(5);
    expect(w[0].start).toBe(1.2);
    expect(w[4].end).toBe(2.85);
  });
  it('keeps timings when word count is unchanged', () => {
    const c = cap('helo world', 0, 2);
    const next = retext(c, 'hello world');
    expect(next.words.map((w) => w.start)).toEqual(c.words.map((w) => w.start));
    expect(next.edited).toBe(true);
  });
  it('splits and merges without losing words', () => {
    const c = cap('one two three four', 0, 4);
    const [a, b] = splitCaption(c, 2);
    expect(captionText(a)).toBe('one two');
    expect(captionText(mergeCaptions(a, b))).toBe('one two three four');
  });
  it('regroups without changing words', () => {
    const src = [cap('One two three. Four five six seven', 0, 5)];
    for (const n of [1, 2, 3]) {
      const out = regroup(src, { ...DEFAULT_GROUPING, mode: 'words', wordsPerCaption: n });
      expect(out.every((c) => c.words.length <= n)).toBe(true);
      expect(out.map(captionText).join(' ')).toBe(captionText(src[0]));
    }
  });
  it('enforces gap without overlap', () => {
    const [a, b] = applyTiming([cap('a', 0, 2, 'a'), cap('b', 1.9, 3, 'b')], DEFAULT_GROUPING);
    expect(a.end).toBeLessThanOrEqual(b.start);
  });
  it('replaces literally', () => {
    const r = searchReplace([cap('cost is (x) today', 0, 2)], '(x)', '$5', false);
    expect(r.count).toBe(1);
    expect(captionText(r.captions[0])).toBe('cost is $5 today');
  });
  it('balances lines within the maximum', () => {
    expect(breakLines('aaaa bbbb cccc dddd'.split(' '), 10, 2)).toEqual([0, 2]);
  });
  it('flags suggestions on manual edits and does not apply them itself', () => {
    const c = { ...cap('um hello there', 0, 2), edited: true };
    const s = suggest([c], 32).find((x) => x.kind === 'Filler word')!;
    expect(s.manual).toBe(true);
    expect(captionText(c)).toBe('um hello there');
    expect(captionText(s.apply(c)[0])).toBe('hello there');
  });
});

describe('subtitle files', () => {
  const caps = [cap('Hello <world> & friends', 1, 3.5), cap('नमस्ते दोस्तों', 4, 5, 'c2')];
  it('round-trips SRT and VTT', () => {
    for (const text of [toSRT(caps), toVTT(caps)]) {
      const back = parseSubtitles(text, 's', 'a');
      expect(back.map((c) => [c.start, c.end])).toEqual([[1, 3.5], [4, 5]]);
      expect(captionText(back[1])).toBe('नमस्ते दोस्तों');
    }
    expect(captionText(parseSubtitles(toVTT(caps), 's', 'a')[0])).toContain('&');
  });
  it('writes ASS colours and events', () => {
    expect(assColor('#ff8000')).toBe('&H000080FF');
    const out = toASS(caps, BUILT_IN_STYLES);
    expect(out).toContain('[V4+ Styles]');
    expect(out).toContain('0:00:01.00,0:00:03.50');
    expect(toASS(caps, BUILT_IN_STYLES, 1920, 1080, false)).toContain('[V4 Styles]');
  });
});

describe('animation', () => {
  it('shows spoken words at onset while respecting explicit delay and stagger', () => {
    for (const name of ['Word Pop', 'Card Toss', 'Impact Slam']) {
      const a = BUILT_IN_ANIMATIONS.find(p => p.name === name)!;
      expect(entranceFrame(a, 0.999, 1).opacity).toBe(0);
      const first = entranceFrame(a, 1, 1);
      expect(first.opacity).toBeGreaterThanOrEqual(0.75);
      expect(first.blur).toBeLessThan(2);
      expect(entranceFrame({ ...a, delay: 0.1 }, 1.099, 1).opacity).toBe(0);
      expect(entranceFrame({ ...a, timing: 'stagger' }, 1, 1).opacity).toBe(0);
    }
  });
  it('easings start at 0 and end at 1', () => {
    for (const e of EASINGS) { expect(ease(e, 0)).toBeCloseTo(0); expect(ease(e, 1)).toBeCloseTo(1); }
  });
  it('every entrance settles to rest', () => {
    for (const a of BUILT_IN_ANIMATIONS) {
      const f = entranceFrame(a, 100, 0);
      expect([f.opacity, f.scale, f.sx, f.sy, f.blur]).toEqual([1, 1, 1, 1, 0]);
      expect([f.clip, f.mask, f.layers, f.glyph, f.ghost]).toEqual([undefined, undefined, undefined, undefined, undefined]);
      expect(Math.abs(f.x) + Math.abs(f.y) + Math.abs(f.flip)).toBe(0);
    }
  });
  it('keeps earlier presets and uses every entrance', () => {
    for (const name of ['Clean', 'Word Pop', 'Karaoke', 'Highlight Box', 'Minimal Underline', 'Split Reveal']) expect(BUILT_IN_ANIMATIONS.some((a) => a.name === name)).toBe(true);
    expect(new Set(BUILT_IN_ANIMATIONS.map((a) => a.id)).size).toBe(BUILT_IN_ANIMATIONS.length);
    for (const e of ENTRANCES) expect(BUILT_IN_ANIMATIONS.some((a) => a.entrance === e) || e === 'None').toBe(true);
    expect(EXITS).toContain('Letter Fall');
  });
  it('every entrance and exit yields finite values part way through', () => {
    for (const entrance of ENTRANCES) for (const exit of EXITS) {
      const a = { ...BUILT_IN_ANIMATIONS[0], entrance, exit };
      for (const t of [0, 0.05, 0.17, 0.33, 0.9, 1.95]) {
        const f = applyExit(a, entranceFrame(a, t, 0, { i: 1, n: 3 }), t, 2, { i: 1, n: 3 });
        for (const v of [f.opacity, f.x, f.y, f.scale, f.sx, f.sy, f.rotate, f.flip, f.blur]) expect(Number.isFinite(v)).toBe(true);
      }
    }
  });
});

describe('templates and keywords', () => {
  it('every template points at a real animation and has its own id', () => {
    for (const t of TEMPLATES) expect(BUILT_IN_ANIMATIONS.some((a) => a.id === t.animationId)).toBe(true);
    expect(new Set(TEMPLATES.map((t) => t.style.id)).size).toBe(TEMPLATES.length);
  });
  it('applies to chosen captions only and leaves words untouched', () => {
    const captions = [cap('hello there', 0, 1, 'a'), cap('second line', 1, 2, 'b')];
    const out = withTemplate({ captions, styles: BUILT_IN_STYLES }, TEMPLATES[0], ['b']);
    expect(out.captions[0]).toBe(captions[0]);
    expect(out.captions[1].styleId).toBe(TEMPLATES[0].style.id);
    expect(out.captions[1].words.map((w) => w.text)).toEqual(['second', 'line']);
  });
  it('prefers words marked by hand', () => {
    const c = cap('the absolutely tiny dog', 0, 2);
    const auto = keywordIds(c, TEMPLATES[0].style);
    expect([...auto]).toEqual([c.words[1].id]);
    c.words[3].highlight = true;
    expect([...keywordIds(c, TEMPLATES[0].style)]).toEqual([c.words[3].id]);
  });
});
