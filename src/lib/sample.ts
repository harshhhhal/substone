/** Placeholder transcripts used until a transcription backend is connected. */
import type { Caption, GroupingSettings } from '../types';
import { regroup, timeWords } from './captions';
import { uid } from './util';

const TEXT: Record<string, string[]> = {
  English: ['Welcome back to the channel.', 'um today I want to show you my new project.', 'It turns any video into captions on your own computer.', 'Nothing is uploaded and nothing is stored in the cloud.', 'you can edit every word and change how it moves.', 'Pick a style, preview it, and export when you are happy.'],
  Hinglish: ['Hello dosto, welcome back.', 'Aaj main aapko apna new project dikhane wala hoon.', 'Yeh video ke captions aapke computer par hi banata hai.', 'matlab koi cloud upload nahi hai.', 'Har word ko edit karo aur apna style choose karo.'],
  Hindi: ['नमस्ते दोस्तों, आपका स्वागत है।', 'आज मैं आपको अपना नया प्रोजेक्ट दिखाऊँगा।', 'यह आपके कंप्यूटर पर ही कैप्शन बनाता है।'],
  Marathi: ['नमस्कार मित्रांनो, तुमचे स्वागत आहे.', 'आज मी तुम्हाला माझा नवीन प्रकल्प दाखवणार आहे.', 'हे तुमच्या संगणकावरच कॅप्शन तयार करते.'],
  Malayalam: ['എല്ലാവർക്കും സ്വാഗതം.', 'ഇന്ന് ഞാൻ എന്റെ പുതിയ പ്രോജക്റ്റ് കാണിക്കാം.'],
  Tamil: ['அனைவருக்கும் வணக்கம்.', 'இன்று என் புதிய திட்டத்தை காட்டுகிறேன்.'],
  Telugu: ['అందరికీ నమస్కారం.', 'ఈ రోజు నా కొత్త ప్రాజెక్ట్ చూపిస్తాను.'],
};

export function sampleCaptions(language: string, duration: number, g: GroupingSettings, styleId: string, animationId: string): Caption[] {
  const lines = TEXT[language] ?? TEXT.English;
  const out: Caption[] = [];
  let t = 0.4;
  for (let i = 0; t < duration - 0.8 && i < 2000; i++) {
    const text = lines[i % lines.length];
    const len = Math.min(text.split(' ').length * 0.36, duration - t);
    out.push({ id: uid('cap'), start: t, end: t + len, words: timeWords(text, t, t + len), styleId, animationId });
    t += len + 0.45;
  }
  return regroup(out, g);
}
