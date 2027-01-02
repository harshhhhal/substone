import { describe, expect, it } from 'vitest';
import { captionScript, convertScript, romanize, switchScript } from '../src/lib/script';
import { toSRT, toVTT } from '../src/lib/formats';
import { retext, timeWords } from '../src/lib/captions';

const original = [{
  id: 'line', start: 0.1, end: 3, styleId: 'bold_white', animationId: 'word_pop',
  words: timeWords('माझे नाव Sam आहे।', 0.1, 3).map(w => ({ ...w, highlight: true, confidence: 0.9 })),
}];

describe('caption script', () => {
  it('romanizes Hindi and Marathi locally, preserving mixed text', () => {
    expect(romanize('नमस्ते! आप कैसे हैं?')).toBe('namaste! aap kaise hain?');
    expect(romanize('आपला दिवस कसा आहे?')).toBe('aapla divas kasa aahe?');
    expect(romanize('हिंदी, मराठी + English १२३।')).toBe('hindi, marathi + English 123.');
    expect(romanize('ज़िंदगी')).toBe('zindagi');
    expect(captionScript([{ ...original[0], words: timeWords('English only', 0, 1) }])).toBeNull();
  });
  it('preserves timing, metadata, and exact originals through save and export', () => {
    const latin = switchScript(original, 'latin');
    expect(captionScript(original)).toBe('original');
    expect(captionScript(latin)).toBe('latin');
    expect(toSRT(latin)).toContain('maajhe naav Sam aahe.');
    expect(toVTT(latin)).toContain('00:00:00.100 --> 00:00:03.000');
    expect(switchScript(JSON.parse(JSON.stringify(latin)), 'original')).toEqual(original);
    expect(switchScript(latin, 'latin')).toEqual(latin);
  });
  it('retains custom spellings until the source changes', () => {
    const latin = switchScript(original, 'latin');
    latin[0].words[0].text = 'Majhe';
    const native = switchScript(latin, 'original');
    expect(native[0].words[0].text).toBe('माझे');
    expect(switchScript(native, 'latin')[0].words[0].text).toBe('Majhe');
    native[0].words[0].text = 'नाव';
    expect(switchScript(native, 'latin')[0].words[0].text).toBe('naav');
  });
});

it('keeps a multi-syllable reading on one anchor and remembers both edits', async () => {
  const input = [{ ...original[0], words: timeWords('你好 Sam', .1, 3) }];
  const latin = await convertScript(input, 'latin', 'Chinese', async () => ['ni hao']);
  expect(latin[0].words[0]).toMatchObject({ ...input[0].words[0], text: 'Ni hao' });
  const revised = retext(latin[0], 'Ni Hao Sam');
  const native = await convertScript([revised], 'original', 'Chinese');
  expect(native[0].words[0].text).toBe('你好');
  native[0].words[0].text = '您好';
  const again = await convertScript(JSON.parse(JSON.stringify(native)), 'latin', 'Chinese');
  expect(again[0].words.map(w => w.text)).toEqual(['Ni Hao', 'Sam']);
  expect((await convertScript(again, 'original', 'Chinese'))[0].words[0].text).toBe('您好');
});

it('restores individual native timings and marks after a merged Roman spelling', async () => {
  const input = [{ ...original[0], words: timeWords('नमस्ते आप Sam', .1, 3) }];
  input[0].words[1].highlight = true;
  const latin = await convertScript(input, 'latin', 'Hindi');
  const merged = retext(latin[0], 'NamasteAap Sam');
  const native = await convertScript([merged], 'original', 'Hindi');
  expect(native[0].words).toMatchObject(input[0].words);
  const again = await convertScript(native, 'latin', 'Hindi');
  expect(again[0].words.map(w => w.text)).toEqual(['NamasteAap', 'Sam']);
  expect(again[0].words[0].highlight).toBe(true);
});

it('declines partial readings without changing native data', async () => {
  const input = [{ ...original[0], words: timeWords('こんにちは', .1, 3) }];
  await expect(convertScript(input, 'latin', 'Japanese', async words => words)).rejects.toThrow('unavailable');
  expect(input[0].words[0].text).toBe('こんにちは');
});

it('uses sentence case for informal Hindi and Marathi without changing English', async () => {
  for (const [source, expected] of [['आप कैसे हैं?', 'Aap kaise hain?'], ['तुम्ही कसे आहात?', 'Tumhi kase aahat?']]) {
    const caps = [{ ...original[0], words: timeWords(source, .1, 3) }];
    const result = await convertScript(caps, 'latin', 'Auto');
    expect(result[0].words.map(w => w.text).join(' ')).toBe(expected);
  }
});
