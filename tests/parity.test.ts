/** The backend groups words in Python. It must give what regroup() gives here for the same words. */
import { describe, expect, it } from 'vitest';
import { regroup } from '../src/lib/captions';
import cases from '../backend/tests/fixtures/grouping.json';
import type { GroupingSettings } from '../src/types';

describe('backend grouping parity', () => {
  it(`matches the Python implementation on ${cases.length} cases`, () => {
    for (const c of cases) {
      const all = { id: 'c', start: 0, end: 1e9, words: c.words, styleId: '', animationId: '' };
      const out = regroup([all], c.grouping as GroupingSettings).map((x) => ({ start: x.start, end: x.end, words: x.words.map((w) => [w.text, w.start, w.end]) }));
      expect(out).toEqual(c.expected);
    }
  });
});
