import { describe, expect, it } from 'vitest';
import { captionScript, romanize, switchScript } from '../src/lib/script';
import { toSRT, toVTT } from '../src/lib/formats';
import { timeWords } from '../src/lib/captions';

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
