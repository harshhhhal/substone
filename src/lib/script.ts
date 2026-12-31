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
  मैं:'main', हैं:'hain', में:'mein', नहीं:'nahi', यहाँ:'yahaan', वहाँ:'vahaan', हाँ:'haan', हूँ:'hoon',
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
  if (caps.some(c => c.words.some(w => w.devanagari != null))) return 'latin';
  return caps.some(c => c.words.some(w => /[\u0900-\u097f]/.test(w.text))) ? 'original' : null;
}

function switchWord(w: Word, script: Script): Word {
  const { devanagari, romanOverride, ...word } = w;
  if (script === 'latin') {
    if (devanagari != null) return w;
    const text = romanOverride?.source === w.text ? romanOverride.text : romanize(w.text);
    return text === w.text ? w : { ...word, text, devanagari: w.text };
  }
  if (devanagari == null) return w;
  // Romanization is lossy. Always restore the original Unicode string.
  word.text = devanagari;
  return w.text === romanize(devanagari) ? word
    : { ...word, romanOverride: { source: devanagari, text: w.text } };
}

export function switchScript(caps: Caption[], script: Script): Caption[] {
  return caps.map(c => ({ ...c, words: c.words.map(w => switchWord(w, script)) }));
}
