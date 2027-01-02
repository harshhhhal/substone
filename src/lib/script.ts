import type { Caption, Word } from '../types';

// Informal Roman spellings for captions. Keep punctuation and mixed Latin text.
const consonants: Record<string, string> = {
  क:'k', ख:'kh', ग:'g', घ:'gh', ङ:'ng', च:'ch', छ:'chh', ज:'j', झ:'jh', ञ:'ny',
  ट:'t', ठ:'th', ड:'d', ढ:'dh', ण:'n', त:'t', थ:'th', द:'d', ध:'dh', न:'n',
  प:'p', फ:'ph', ब:'b', भ:'bh', म:'m', य:'y', र:'r', ल:'l', व:'v', श:'sh',
  ष:'sh', स:'s', ह:'h', ळ:'l', ऱ:'r', ऩ:'n', ऴ:'l',
};
const nukta: Record<string, string> = { क:'q', ख:'kh', ग:'gh', ज:'z', ड:'r', ढ:'rh', फ:'f', य:'y' };
const vowels: Record<string, string> = {
  अ:'a', आ:'aa', इ:'i', ई:'ee', उ:'u', ऊ:'oo', ऋ:'ri', ए:'e', ऐ:'ai', ओ:'o', औ:'au', ॲ:'a', ऑ:'o', ऍ:'e',
  'ा':'aa', 'ि':'i', 'ी':'i', 'ु':'u', 'ू':'oo', 'ृ':'ri', 'े':'e', 'ै':'ai', 'ो':'o', 'ौ':'au', 'ॅ':'a', 'ॉ':'o',
  'ॆ':'e', 'ॊ':'o', 'ः':'h', 'ॐ':'om',
};
const common: Record<string, string> = {
  आहात:'aahat', मैं:'main', हैं:'hain', में:'mein', नहीं:'nahi', यहाँ:'yahaan', वहाँ:'vahaan', हाँ:'haan', हूँ:'hoon',
  यह:'yeh', वह:'woh', वे:'ve', एक:'ek', और:'aur', बहुत:'bahut', क्योंकि:'kyunki', कौन:'kaun',
  हिंदी:'hindi', हिन्दी:'hindi', महाराष्ट्र:'maharashtra', मराठी:'marathi', आहे:'aahe', आहेत:'aahet',
  नाही:'nahi', माझं:'maajha', तुमचं:'tumcha', कसं:'kasa', मी:'mi', नाव:'naav', पुणे:'pune',
  करते:'karte', करना:'karna', करता:'karta', करती:'karti', आपका:'aapka', आपकी:'aapki', आपके:'aapke',
  नमस्कार:'namaskar', धन्यवाद:'dhanyavaad', स्वागत:'swaagat', भारत:'bhaarat', आज:'aaj',
  मुंबई:'mumbai', आई:'aai', आहेस:'aahes', आम्ही:'aamhi', तुम्ही:'tumhi', तुम्हाला:'tumhaala',
  कुठे:'kuthe', इंग्लिश:'english', अच्छा:'achha', क्या:'kya', नाम:'naam', ठीक:'theek', भी:'bhi',
  ज्ञान:'gyaan', समय:'samay', शहर:'shahar', चाहिए:'chaahiye', लिए:'liye', कैसे:'kaise',
};

function romanWord(input: string): string {
  const word = input.normalize('NFC').replace(/[\u200c\u200d]/g, '');
  if (common[word]) return common[word];
  let out = '';
  for (let i = 0; i < word.length; i++) {
    const c = word[i];
    if (consonants[c]) {
      let sound = consonants[c];
      if (word[i + 1] === '़') { sound = nukta[c] ?? sound; i++; }
      out += sound;
      const next = word[i + 1];
      // A halant suppresses the inherent vowel. A matra supplies its own.
      if (next === '्') i++;
      else if (next && (consonants[next] || /[अ-औंँः]/.test(next))) {
        // Drop the weak medial vowel in e.g. आपला (aapla), सबको (sabko).
        const weak = /[aeiou]$/.test(out.slice(0, -sound.length)) && consonants[next]
          && /[ािीुूेैोौॅॉ]/.test(word[i + 2] ?? '');
        if (!weak) out += 'a';
      }
    } else if (c === 'ं' || c === 'ँ') {
      out += /[पफबभम]/.test(word[i + 1] ?? '') ? 'm' : 'n';
    } else out += vowels[c] ?? c;
  }
  return out.replace(/(.)aa$/, '$1a');
}

export function romanize(text: string): string {
  return text.replace(/[\u0900-\u0963\u200c\u200d]+/g, romanWord)
    .replace(/[०-९]/g, digit => String(digit.charCodeAt(0) - 0x966))
    .replace(/॥|।/g, '.');
}

export type Script = 'original' | 'latin';

export function captionScript(caps: Caption[]): Script | null {
  if (caps.some(c => c.words.some(w => w.nativeText != null || w.devanagari != null))) return 'latin';
  return caps.some(c => c.words.some(w => needsRoman(w.text) || w.customRoman != null)) ? 'original' : null;
}

const nonLatin = /(?=\p{L})(?!\p{Script=Latin})./u;
const needsRoman = (s: string) => nonLatin.test(s) || /[०-९।॥]/u.test(s);

function switchWord(w: Word, script: Script, readings?: Map<string, string>): Word {
  const { nativeText, devanagari, generatedRoman, romanOverride, customRoman, ...word } = w;
  const source = nativeText ?? devanagari;
  if (script === 'latin') {
    if (source != null) return w;
    const text = customRoman ?? (romanOverride?.source === word.text ? romanOverride.text :
      readings?.get(word.text) ?? romanize(word.text));
    if (text === word.text && !customRoman) return w;
    return { ...word, text, nativeText: word.text, generatedRoman: text, ...(customRoman ? { customRoman } : {}) };
  }
  if (source == null) return w;
  const edited = w.text !== (generatedRoman ?? romanize(source));
  word.text = source;
  if (readings && (edited || customRoman)) return { ...word, customRoman: w.text };
  if (edited || customRoman || (readings && nonLatin.test(romanize(source)))) {
    return { ...word, romanOverride: { source, text: w.text } };
  }
  return word;
}

export function joinReadings(words: Word[], text: string): Word {
  const nativeParts = words.flatMap(w => w.nativeParts ?? [switchWord(w, 'original', new Map())]);
  const first = nativeParts[0];
  const last = nativeParts[nativeParts.length - 1];
  return { ...first, nativeParts, nativeText: nativeParts.map(w => w.text).join(' '), text, end: last.end,
    highlight: nativeParts.some(w => w.highlight), animationId: nativeParts.find(w => w.animationId)?.animationId };
}

function switchWords(words: Word[], script: Script, readings?: Map<string, string>) {
  const result: Word[] = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (script === 'original' && w.nativeParts?.length) {
      const group = w.nativeParts;
      const from = group[0].start, span = group[group.length - 1].end - from;
      const retime = (time: number) => span > 0 ? w.start + (time - from) / span * (w.end - w.start) : w.start;
      const join = { ids: group.map(item => item.id), text: w.text };
      result.push(...group.map((item, j) => ({ ...item, start: retime(item.start), end: retime(item.end),
        romanJoin: j === 0 ? join : undefined })));
    } else if (script === 'latin' && w.romanJoin?.ids.length &&
      w.romanJoin.ids.every((id, j) => words[i + j]?.id === id)) {
      const n = w.romanJoin.ids.length;
      result.push(joinReadings(words.slice(i, i + n), w.romanJoin.text));
      i += n - 1;
    } else result.push(switchWord(w, script, readings));
  }
  return result;
}

export function switchScript(caps: Caption[], script: Script, readings?: Map<string, string>): Caption[] {
  return caps.map(c => ({ ...c, words: switchWords(c.words, script, readings) }));
}

type Convert = (words: string[], language: string) => Promise<string[]>;

// A reading can contain spaces. Keep it on its source word so a pronunciation
// never invents additional acoustic boundaries or shifts the next keyword.
export async function convertScript(caps: Caption[], script: Script, language: string, convert?: Convert) {
  const readings = new Map<string, string>();
  if (script === 'latin') {
    const unique = new Set<string>();
    for (const c of caps) for (const w of c.words) {
      if (!w.customRoman && w.romanOverride?.source !== w.text && nonLatin.test(romanize(w.text))) unique.add(w.text);
    }
    const words = [...unique];
    if (words.length && !convert) throw new Error('Connect the local backend to romanize this script.');
    if (language === 'Auto' && words.some(w => /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(w))) language = 'Japanese';
    for (let i = 0; i < words.length; i += 500) {
      const batch = words.slice(i, i + 500);
      const result = await convert!(batch.map(romanize), language);
      if (result.length !== batch.length || result.some(text => !text.trim() || nonLatin.test(text))) {
        throw new Error('Romanization is unavailable for part of this script. Native text was kept.');
      }
      batch.forEach((word, index) => readings.set(word, result[index]));
    }
  }
  const converted = switchScript(caps, script, readings);
  if (script === 'latin') {
    let sentenceStart = true;
    for (const c of converted) for (const w of c.words) {
      if (sentenceStart && w.nativeText && !w.customRoman && !w.nativeParts && w.generatedRoman === w.text) {
        w.text = w.text.replace(/^[a-z]/, letter => letter.toUpperCase());
        w.generatedRoman = w.text;
      }
      sentenceStart = /[.!?。！？؟]$/u.test(w.text);
    }
  }
  return converted;
}
