import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CaptionView } from '../src/components/CaptionRenderer';
import { BUILT_IN_ANIMATIONS, entranceFrame, fitMotion, isJoinedScript, sweep } from '../src/lib/animation';
import { captionFont } from '../src/lib/styles';
import { TEMPLATES, templateMotion, type Template } from '../src/lib/templates';

const animations = BUILT_IN_ANIMATIONS;
const preset = (t: Template) => animations.find(a => a.id === t.animationId)!;
const editorial = TEMPLATES.filter(t => t.category === 'Editorial' && t.animationId !== 'clean');

function render(t: Template, time: number, text: string) {
  const words = text.split(' ').map((word, i) => ({
    text: word, id: String(i), start: [.1, 1.05, 1.7][i], end: [.35, 1.23, 1.84][i],
  }));
  return renderToStaticMarkup(createElement(CaptionView, {
    caption: { id: 'test', styleId: t.id, animationId: t.animationId, start: 0, end: 1.86, words },
    style: t.style, time, animations, k: 1, maxChars: 32,
  }));
}

describe('Editorial word timing', () => {
  it.each(editorial)('$name waits for the spoken word and fits a short last syllable', t => {
    const a = templateMotion(t.style, preset(t));
    expect(a.timing).toBe('spoken');
    expect(a.level).not.toBe('caption');
    const short = fitMotion(a, .14, a.level === 'character' ? 6 : 1);
    expect(entranceFrame(short, 1.62, 1.7).opacity).toBe(0);
    expect(entranceFrame(short, 1.82, 1.7).opacity).toBe(1);
    const finalWord = (time: number) => render(t, time, 'Stop then speak').split('data-word="2"')[1];
    expect(finalWord(1.62)).toContain('opacity:0');
    expect(finalWord(1.82)).not.toContain('opacity:0');
  });

  it('restarts the typewriter on speech and hides the next word through a pause', () => {
    const t = TEMPLATES.find(t => t.name === 'Night Dispatch')!;
    const last = (time: number) => render(t, time, 'Stop then speak').split('data-word="2"')[1];
    expect(last(1.6).match(/opacity:0/g)).toHaveLength(5);
    expect(last(1.82)).not.toContain('opacity:0');
    expect(last(.9).match(/opacity:0/g)).toHaveLength(5);
  });

  it('reveals Plate per word, including a fork, without changing standalone Sweep Bar', () => {
    const t = TEMPLATES.find(t => t.name === 'Plate')!;
    const base = preset(t);
    const a = templateMotion({ ...t.style, id: t.id + '_abc1234' }, base);
    expect(a.level).toBe('word');
    expect(sweep(a, 1.04, 1.05).bar).toBeNull();
    expect(sweep(a, 1.05, 1.05).bar?.left).toBeGreaterThan(0);
    expect(base.level).toBe('caption');
    const custom = { ...base, id: 'custom' };
    expect(templateMotion(t.style, custom)).toBe(custom);
  });
});

describe('caption typography', () => {
  it('keeps all template IDs unique and uses a single colour control for each print effect', () => {
    expect(new Set(TEMPLATES.map(t => t.id)).size).toBe(TEMPLATES.length);
    for (const { style } of TEMPLATES) if (style.finish) expect(style.finishColor).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it.each(['मेरी हिंदी कहानी', 'माझी मराठी गोष्ट'])('keeps letters joined in %s', phrase => {
    expect(isJoinedScript(phrase)).toBe(true);
    expect(captionFont('Bodoni Moda', phrase)).toContain('Tiro Devanagari Marathi');
    expect(captionFont('Anton', phrase)).toContain('Khand');
    expect(captionFont('Great Vibes', phrase)).toContain('Kalam');
    expect(captionFont('Quicksand', phrase)).toContain('Baloo 2');
    for (const t of TEMPLATES.filter(t => preset(t).level === 'character')) {
      const html = render(t, 1.82, phrase);
      for (const word of phrase.split(' ')) expect(html).toContain(word);
      expect(html).not.toContain('split-flap');
    }
  });

  it('reproduces scan bands when seeking to the same frame', () => {
    const a = animations.find(a => a.entrance === 'Tape Tear')!;
    const first = entranceFrame(a, .12, 0);
    expect(first.layers?.length).toBeGreaterThan(1);
    expect(entranceFrame(a, .28, 0)).not.toEqual(first);
    expect(entranceFrame(a, .12, 0)).toEqual(first);
  });
});
