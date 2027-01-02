import type { Caption, CaptionStyle, GroupingSettings, TranscriptionSettings } from '../types';

export const styleOf = (styles: CaptionStyle[], c?: Caption): CaptionStyle => {
  const base = styles.find((s) => s.id === c?.styleId) ?? styles[0];
  return c?.styleOverride ? { ...base, ...c.styleOverride } : base;
};

export const BUILT_IN_FONTS = ['Montserrat', 'Inter', 'Poppins', 'Anton', 'Bebas Neue', 'IBM Plex Sans', 'DM Sans', 'Space Grotesk', 'Archivo Black', 'Unbounded', 'Instrument Serif', 'Caveat', 'Permanent Marker',
  'Playfair Display', 'Cormorant Garamond', 'Abril Fatface', 'Roboto Condensed', 'Great Vibes', 'Space Mono', 'Lora', 'Open Sans',
  'Raleway', 'Nunito', 'Quicksand', 'Libre Baskerville', 'Barlow Condensed', 'Lilita One', 'Press Start 2P', 'Bodoni Moda',
  'Khand', 'Tiro Devanagari Marathi', 'Kalam', 'Baloo 2',
  'Inter Tight', 'Jost', 'Pinyon Script',
  'Noto Sans Devanagari', 'Noto Sans Malayalam', 'Noto Sans Tamil', 'Noto Sans Telugu'];
export const FONT_FALLBACK = '"Noto Sans Devanagari","Noto Sans Malayalam","Noto Sans Tamil","Noto Sans Telugu","Nirmala UI","Microsoft YaHei","Yu Gothic","Malgun Gothic","Leelawadee UI","Segoe UI",sans-serif';

// Pick a matching Devanagari face before a Latin family with incidental script coverage.
const devanagari = new Map<string, string>();
for (const [face, families] of Object.entries({
  'Tiro Devanagari Marathi': ['Instrument Serif', 'Playfair Display', 'Bodoni Moda', 'Cormorant Garamond', 'Abril Fatface', 'Lora', 'Libre Baskerville'],
  Khand: ['Bebas Neue', 'Anton', 'Barlow Condensed', 'Roboto Condensed'],
  Kalam: ['Great Vibes', 'Caveat', 'Permanent Marker', 'Pinyon Script'],
  'Baloo 2': ['Lilita One', 'Quicksand', 'Nunito', 'Archivo Black'],
})) for (const family of families) devanagari.set(family, face);

export function captionFont(family: string, text = '') {
  const match = /[\u0900-\u097f]/.test(text) && devanagari.get(family);
  return (match ? `"${match}",` : '') + `"${family}",${FONT_FALLBACK}`;
}

const base: CaptionStyle = {
  id: 'bold_white', name: 'Bold White', fontFamily: 'Montserrat', fontWeight: 800, fontSize: 72, letterSpacing: 0, lineHeight: 1.2,
  align: 'center', textCase: 'none', wrap: true, maxLines: 2, color: '#ffffff', highlightActive: false, activeColor: '#ffd84d', inactiveColor: '#ffffff',
  strokeColor: '#000000', strokeWidth: 5, shadow: true, shadowColor: '#000000', shadowBlur: 12, shadowX: 0, shadowY: 5,
  glow: false, glowColor: '#5ce1e6', glowBlur: 18, background: false, backgroundColor: '#000000', backgroundOpacity: 0.7, backgroundRadius: 12, backgroundBlur: 0,
  blur: 0, opacity: 1, x: 50, y: 88, anchor: 'bottom', width: 80, height: 0, safeMargin: 5, padding: 18,
};
const s = (id: string, name: string, o: Partial<CaptionStyle>): CaptionStyle => ({ ...base, id, name, ...o });

export const BUILT_IN_STYLES: CaptionStyle[] = [
  base,
  s('broadcast', 'Broadcast Box', { fontFamily: 'Inter', fontWeight: 500, fontSize: 52, strokeWidth: 0, shadow: false, background: true, backgroundOpacity: 0.75, backgroundRadius: 4, padding: 14, y: 92 }),
  s('spotlight', 'Spotlight Word', { fontFamily: 'Anton', fontWeight: 400, fontSize: 104, textCase: 'uppercase', highlightActive: true, activeColor: '#ffd84d', inactiveColor: '#ffffff', strokeWidth: 7, y: 70, anchor: 'middle' }),
  s('tall', 'Tall Yellow', { fontFamily: 'Bebas Neue', fontWeight: 400, fontSize: 110, color: '#ffd84d', inactiveColor: '#ffd84d', letterSpacing: 2, textCase: 'uppercase' }),
  s('neon', 'Night Glow', { fontFamily: 'Poppins', fontWeight: 600, fontSize: 68, strokeWidth: 0, glow: true, glowColor: '#27d3ff', glowBlur: 26 }),
  s('quiet', 'Quiet Serifless', { fontFamily: 'IBM Plex Sans', fontWeight: 400, fontSize: 46, strokeWidth: 0, shadowBlur: 8, shadowY: 2, y: 93 }),
];

export const DEFAULT_GROUPING: GroupingSettings = { mode: 'sentence', wordsPerCaption: 3, maxChars: 32, maxWords: 7, minDuration: 0.6, maxDuration: 6, gap: 0.04 };
export const DEFAULT_TRANSCRIPTION: TranscriptionSettings = { engine: 'whisper', mode: 'native', model: 'auto', language: 'Auto', device: 'cuda', computeType: 'int8_float16', wordTimestamps: true, vadFilter: true, diarization: false, initialPrompt: '' };
export const LANGUAGES = [
  'Auto', 'English', 'Hinglish', 'Hindi', 'Marathi', 'Malayalam', 'Tamil', 'Telugu', 'Kannada', 'Bengali', 'Gujarati', 'Punjabi', 'Urdu',
  'Assamese', 'Bhili', 'Bhojpuri', 'Bodo', 'Chhattisgarhi', 'Dogri', 'Haryanvi', 'Kashmiri', 'Konkani',
  'Maithili', 'Manipuri', 'Nepali', 'Odia', 'Sanskrit', 'Santali', 'Sindhi', 'Greek', 'Thai',
  'Arabic', 'Chinese', 'French', 'German', 'Indonesian', 'Italian', 'Japanese', 'Korean', 'Portuguese', 'Russian', 'Spanish', 'Turkish', 'Vietnamese',
];
