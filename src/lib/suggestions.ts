/** Rule-based assistance. Every suggestion is a proposal that the person accepts or dismisses. */
import type { Caption } from '../types';
import { captionText, retext, splitCaption } from './captions';

export interface Suggestion {
  id: string;
  captionId: string;
  kind: 'Filler word' | 'Punctuation' | 'Emphasis' | 'Too long';
  before: string;
  after: string;
  manual: boolean;
  apply: (c: Caption) => Caption[];
}

const FILLERS = /^(um+|uh+|erm|hmm+|matlab|basically|actually|literally)[,.]?$/i;
const STRONG = /^(never|always|best|free|new|huge|amazing|important|secret|stop|now|first|only|every|\d+%?)[.,!?]?$/i;

export function suggest(caps: Caption[], maxChars: number): Suggestion[] {
  const out: Suggestion[] = [];
  caps.forEach((c, i) => {
    const text = captionText(c);
    const add = (kind: Suggestion['kind'], after: string, apply: Suggestion['apply'], key = '') =>
      out.push({ id: `${c.id}:${kind}:${key}`, captionId: c.id, kind, before: text, after, manual: !!c.edited, apply });
    if (c.words.length > 1 && c.words.some((w) => FILLERS.test(w.text))) {
      const after = c.words.filter((w) => !FILLERS.test(w.text)).map((w) => w.text).join(' ');
      if (after) add('Filler word', after, (x) => [{ ...x, edited: true, words: x.words.filter((w) => !FILLERS.test(w.text)) }]);
    }
    const startsSentence = i === 0 || /[.!?।]$/.test(captionText(caps[i - 1]));
    if (startsSentence && /^[a-z]/.test(text)) {
      const after = text[0].toUpperCase() + text.slice(1);
      add('Punctuation', after, (x) => [retext(x, after)]);
    }
    const strong = c.words.find((w) => STRONG.test(w.text) && !w.highlight);
    if (strong) add('Emphasis', `Highlight “${strong.text}”`, (x) => [{ ...x, words: x.words.map((w) => (w.id === strong.id ? { ...w, highlight: true } : w)) }]);
    if (text.length > maxChars * 2 && c.words.length > 3) {
      const mid = Math.ceil(c.words.length / 2);
      add('Too long', `Split after “${c.words[mid - 1].text}”`, (x) => splitCaption(x, mid));
    }
  });
  return out;
}
