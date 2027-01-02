/** Ready-made caption looks: typography, colour, keyword treatment, position and motion together. */
import type { AnimationPreset, CaptionStyle, Lockup } from '../types';
import { BUILT_IN_STYLES } from './styles';
import { BUILT_IN_ANIMATIONS } from './animation';

export const TEMPLATE_CATEGORIES = [
  'Creator', 'Editorial', 'Cinematic', 'Handmade', 'Playful', 'Artistic',
] as const;
export type TemplateCategory = typeof TEMPLATE_CATEGORIES[number];
export interface Template { id: string; name: string; category: TemplateCategory; animationId: string; style: CaptionStyle; sample: string; tags?: string }

// Rank visible changes, including styles that change without a motion preset.
const motions = new Map(BUILT_IN_ANIMATIONS.map(a => [a.id, a]));

/** Only the template's original motion follows speech. Custom motion keeps the user's timing. */
export function templateMotion(style: CaptionStyle, a: AnimationPreset): AnimationPreset {
  const id = editorial.has(style.id) ? style.id : style.id.replace(/_[a-z0-9]{7}$/, '');
  if (editorial.get(id) !== a.id || a.timing === 'spoken' || a.entrance === 'None') return a;
  return { ...a, timing: 'spoken', level: a.level === 'character' ? 'character' : 'word' };
}
export function motionScore(t: Template): number {
  const preset = motions.get(t.animationId);
  const a = preset && templateMotion(t.style, preset);
  const { layout, artwork, highlightActive } = t.style;
  let score = layout === 'solo' ? 4 : highlightActive ? 1 : 0;
  if (artwork && ['twinkle', 'terminal', 'tape', 'combo', 'vinyl', 'orbit', 'equalizer'].includes(artwork)) score++;
  if (!a) return score;
  if (a.entrance !== 'None') {
    score += a.level === 'character' ? 6 : a.level === 'word' ? 3 : 1;
    if (a.entrance !== 'Fade') score += 2;
    if (['Slam', 'Toss', 'Jelly', 'Echo Trail', 'Chroma Snap', 'Depth Build', 'Split Join', 'Rise and Pop'].includes(a.entrance)) score += 2;
  }
  if (a.emphasis !== 'None') score += ['Punch', 'Shake', 'Wave', 'Elastic', 'Lift', 'Keyword Swell'].includes(a.emphasis) ? 3 : 1;
  if (a.exit !== 'None' && a.exit !== 'Fade Out') score++;
  return score;
}

export function byMotion(mostFirst: boolean) {
  return (a: Template, b: Template) => (motionScore(b) - motionScore(a)) * (mostFirst ? 1 : -1);
}

const plain: CaptionStyle = { ...BUILT_IN_STYLES[0], strokeWidth: 0, shadowBlur: 18, shadowY: 4, shadowColor: '#00000099', y: 80, anchor: 'middle', autoKeyword: true, layout: 'lines', tilt: 0, keyword: {} };
const t = (name: string, category: TemplateCategory, animationId: string, sample: string, style: Partial<CaptionStyle>): Template => {
  const id = `tpl_${name.toLowerCase().replace(/[^a-z]+/g, '_')}`;
  return { id, name, category, animationId, sample, style: { ...plain, ...(style.layout === 'stack' ? { maxLines: 4 } : {}), ...style, id, name } };
};

// Artwork is optional project data. Original templates keep their existing IDs and rendering.
const edition = (name: string, theme: string, animationId: string, sample: string, tags: string,
  style: Partial<CaptionStyle> & Required<Pick<CaptionStyle, 'artwork'>>) => ({
  ...t(name, 'Artistic', animationId, sample, {
    width: 86, padding: 30, y: 82, anchor: 'bottom', lineHeight: 1.22, ...style,
  }), tags: `${theme} ${tags}`,
});
const paper = (backgroundColor: string, color: string, backgroundRadius = 4): Partial<CaptionStyle> => ({
  background: true, backgroundColor, backgroundOpacity: 1, backgroundRadius, color, inactiveColor: color, shadow: false,
});

// Hold the entire cue on screen. Spoken highlights change colour without moving the line.
const subtitle = (name: string, category: 'Creator' | 'Editorial' | 'Cinematic', sample: string, tags: string,
  style: Partial<CaptionStyle>): Template => ({
  ...t(name, category, 'clean', sample, {
    fontFamily: 'Inter', fontWeight: 600, fontSize: 54, lineHeight: 1.24,
    layout: 'subtitle', anchor: 'bottom', y: 90, width: 88, padding: 12, autoKeyword: false,
    strokeWidth: 2, shadowColor: '#000000cc', shadowBlur: 6, shadowY: 3,
    inactiveColor: style.color ?? '#ffffff', ...style,
  }),
  tags: 'subtitle dialogue ' + tags,
});

// Motion follows word timestamps. Keep short phrases together and leave room for faces.
const spoken = (name: string, category: TemplateCategory, animationId: string, sample: string, tags: string,
  style: Partial<CaptionStyle>): Template => ({
  ...t(name, category, animationId, sample, {
    fontFamily: 'DM Sans', fontWeight: 700, fontSize: 60, lineHeight: 1.16,
    width: 86, y: 82, anchor: 'bottom', padding: 10, layout: 'subtitle', maxLines: 3,
    shadowColor: '#080518cc', shadowBlur: 8, shadowY: 3, strokeWidth: 1.5,
    autoKeyword: false, ...style,
  }), tags: 'subtitle ' + tags,
});

const travelCaption: Partial<CaptionStyle> = {
  layout: 'phrase', autoKeyword: true, anchor: 'middle', y: 67.4, width: 90, fontFamily: 'Poppins', fontWeight: 600,
  fontSize: 58, letterSpacing: -1.6, lineHeight: 1.14, strokeWidth: 0, shadowColor: '#180e0b99', shadowBlur: 5,
  shadowY: 3,
  keyword: { endingWords: 0, weight: 800, scale: 1.26, textCase: 'uppercase', color: '#ed4816', strokeColor: '#fff9ed',
    strokeWidth: 3, letterSpacing: -1.1 },
};

export const TEMPLATES: Template[] = [
  subtitle('Talking Head', 'Creator', 'It took practice.', 'shorts reels face camera bold yellow keyword', {
    fontFamily: 'Montserrat', fontWeight: 700, fontSize: 62, letterSpacing: -1.7, strokeWidth: 3, y: 74,
    autoKeyword: true,
    keyword: { color: '#ffe155', font: 'Anton', weight: 400, scale: 1.2, letterSpacing: 0.6, textCase: 'uppercase' },
    shadowBlur: 0, shadowY: 5,
  }),
  subtitle('Podcast Clip', 'Creator', 'I hear that a lot.', 'interview follow spoken word mint dark', {
    fontFamily: 'Nunito', fontWeight: 800, fontSize: 61, y: 79, padding: 19, strokeWidth: 0, background: true,
    backgroundColor: '#141218', backgroundOpacity: .91, backgroundRadius: 38, shadow: false, highlightActive: true,
    activeColor: '#74f5c4', letterSpacing: -0.7,
  }),
  subtitle('Screen Tutorial', 'Creator', 'Tap to open it.', 'tutorial demo upper top clear controls how to', {
    ...paper('#ffedaa', '#211c13', 9), strokeWidth: 0, fontWeight: 700, fontSize: 52, padding: 17, anchor: 'top',
    y: 10, finishColor: '#302412', fontFamily: 'Space Grotesk', letterSpacing: -0.6, finish: 'plinth',
  }),
  subtitle('Day in My Life', 'Creator', 'We got up early.', 'daily vlog soft pastel pink lifestyle', {
    fontFamily: 'Quicksand', fontSize: 57, y: 81, color: '#ffe0ed', strokeWidth: 2, strokeColor: '#341b2c',
    shadowColor: '#341b2c', shadowBlur: 2, shadowY: 4, fontWeight: 700, letterSpacing: -1.2, autoKeyword: true,
    keyword: { font: 'Caveat', weight: 700, scale: 1.42, letterSpacing: 0, color: '#fff8ec' },
  }),
  subtitle('Follow Along', 'Creator', 'Breathe out slowly.', 'fitness coach lesson workout spoken word cyan', {
    fontFamily: 'Barlow Condensed', fontWeight: 800, fontSize: 75, y: 70, strokeWidth: 3, highlightActive: true,
    activeColor: '#74e9ff', letterSpacing: 0.7, textCase: 'uppercase', lineHeight: 1.06,
  }),
  subtitle('Quick Tip', 'Creator', 'Save a copy first.', 'explainer how to tutorial white violet keyword', {
    ...paper('#fcfaff', '#211a32', 14), fontFamily: 'Poppins', fontWeight: 700, fontSize: 53, y: 81, padding: 16,
    strokeWidth: 0, autoKeyword: true,
    keyword: { color: '#6132bb', font: 'Poppins', weight: 800, scale: 1.06, letterSpacing: -1.2 }, letterSpacing: -1.1,
    backgroundRadius: 4, finish: 'margin', finishColor: '#6732cb',
  }),

  subtitle('Field Interview', 'Editorial', 'I grew up here.', 'documentary left interview lower third', {
    fontFamily: 'Open Sans', fontWeight: 300, fontSize: 54, align: 'left', y: 87, background: true,
    backgroundColor: '#0b1925', backgroundOpacity: .85, backgroundRadius: 2, strokeWidth: 0, padding: 21,
    shadow: false, letterSpacing: 0.6, finish: 'margin', finishColor: '#e7c777',
  }),
  subtitle('Print Edition', 'Editorial', 'It began in June.', 'cream print book essay narration serif italic', {
    ...paper('#fff2db', '#281f1c', 0), fontFamily: 'Lora', fontWeight: 400, fontSize: 56, padding: 22, strokeWidth: 0,
    autoKeyword: true,
    keyword: { italic: true, color: '#963519', font: 'Playfair Display', weight: 700, scale: 1.14, letterSpacing: -0.9 },
    letterSpacing: 0.1,
  }),
  subtitle('Video Essay', 'Editorial', 'The city changed.', 'mixed type essay commentary serif italic', {
    fontFamily: 'Raleway', fontWeight: 300, fontSize: 55, y: 86, strokeWidth: 1, shadowBlur: 8, autoKeyword: true,
    keyword: { font: 'Cormorant Garamond', weight: 700, italic: true, scale: 1.44, color: '#ffddb2', letterSpacing: -1 },
    letterSpacing: 1,
  }),
  subtitle('News Desk', 'Editorial', 'The vote is over.', 'news report broadcast upper blue white clear lower third', {
    fontFamily: 'Roboto Condensed', align: 'left', fontSize: 57, anchor: 'top', y: 9,
    ...paper('#153e8b', '#ffffff', 0), strokeWidth: 0, padding: 15, fontWeight: 700, letterSpacing: 1.6,
    textCase: 'uppercase', finish: 'plinth', finishColor: '#e73132',
  }),
  subtitle('Reading Guide', 'Editorial', 'Read it out loud.', 'language education lesson spoken word light', {
    ...paper('#f6faf5', '#1a252d', 5), fontWeight: 400, fontSize: 49, padding: 22, strokeWidth: 0,
    highlightActive: true, activeColor: '#a12737', fontFamily: 'Libre Baskerville', letterSpacing: 0.1,
    lineHeight: 1.44, backgroundRadius: 1,
  }),
  subtitle('Pull Quote', 'Editorial', 'We had no map.', 'documentary portrait left highlight block quote', {
    fontFamily: 'Lora', fontWeight: 400, fontSize: 55, align: 'left', y: 83, lineHeight: 1.43, strokeWidth: 0,
    background: true, backgroundColor: '#16171b', backgroundOpacity: .88, backgroundRadius: 3, shadow: false,
    padding: 18, autoKeyword: true,
    keyword: { plate: '#ffdb86', color: '#231a12', font: 'Lora', weight: 400, scale: 1, letterSpacing: 0, italic: true },
    letterSpacing: -0.6,
  }),

  subtitle('Film Dialogue', 'Cinematic', 'Are you coming?', 'classic movie white outline film translation', {
    fontWeight: 600, fontSize: 49, y: 92, strokeWidth: 1.8, shadowBlur: 3, shadowY: 2, fontFamily: 'Open Sans',
    letterSpacing: -0.25, lineHeight: 1.32,
  }),
  subtitle('Festival Yellow', 'Cinematic', 'Wait for me.', 'foreign film translation yellow vintage cinema', {
    fontFamily: 'Roboto Condensed', fontSize: 59, color: '#ffdf54', y: 91, strokeWidth: 1.8, shadowBlur: 0, shadowY: 3,
    shadowColor: '#000000', fontWeight: 400, letterSpacing: 0.2,
  }),
  subtitle('Period Drama', 'Cinematic', 'You have my word.', 'classic film warm ivory serif period', {
    fontFamily: 'Cormorant Garamond', fontWeight: 700, fontSize: 67, letterSpacing: 0.25, color: '#fff1d3',
    strokeWidth: 1.6, shadowBlur: 5, shadowY: 2, y: 89, italic: true, lineHeight: 1.18,
  }),
  subtitle('Closed Captions', 'Cinematic', '[door closes]', 'sdh cc accessible high contrast black box sound', {
    ...paper('#000000', '#ffffff', 0), fontSize: 49, fontWeight: 400, lineHeight: 1.3, padding: 18, strokeWidth: 0,
    y: 92, fontFamily: 'Space Mono', letterSpacing: 0.25,
  }),
  subtitle('Above Credits', 'Cinematic', 'Look behind you.', 'upper top translation signs credits titles', {
    fontFamily: 'Raleway', fontWeight: 600, fontSize: 47, anchor: 'top', y: 8,
    strokeWidth: 1.6, shadowBlur: 5, letterSpacing: 4.6, textCase: 'uppercase',
  }),
  subtitle('Midnight Blue', 'Cinematic', 'Is anyone there?', 'cool thriller night widescreen letterbox', {
    fontFamily: 'Lora', fontWeight: 400, fontSize: 50, letterSpacing: 1.4, color: '#d4efff', strokeColor: '#061023',
    strokeWidth: 2, shadowColor: '#020614', shadowBlur: 6, y: 84, finish: 'rules', finishColor: '#afdbef', padding: 19,
  }),

  spoken('Tangerine', 'Creator', 'rise_and_pop', 'Save time for detours', 'travel orange white outline reveal', travelCaption),
  spoken('Tangerine Sky', 'Creator', 'spoken_rise', 'Next stop Kyoto', 'travel upper itinerary destination', {
    ...travelCaption, anchor: 'top', y: 23, fontSize: 48, letterSpacing: 2.5,
    keyword: { ...travelCaption.keyword, font: 'Barlow Condensed', weight: 800, scale: 2.14, strokeWidth: 1.5, letterSpacing: 1.2,
      italic: true },
    fontFamily: 'Montserrat', fontWeight: 700, textCase: 'uppercase', lineHeight: 1.1,
  }),
  spoken('Tangerine Plus', 'Creator', 'rise_and_pop', 'Make it a trip', 'travel sunset contrast glass panel', {
    ...travelCaption, y: 71, padding: 23, lineHeight: 1.21, background: true, backgroundColor: '#151322',
    backgroundOpacity: .81, backgroundRadius: 12, backgroundBlur: 8, shadow: false,
    keyword: { ...travelCaption.keyword, scale: 1.21, color: '#ff8749', strokeWidth: 0, font: 'Poppins', weight: 700,
      letterSpacing: -1.5 },
    fontFamily: 'Nunito', fontWeight: 400, fontSize: 56, letterSpacing: -0.4, finish: 'margin', finishColor: '#ff814a',
  }),

  spoken('Main Take', 'Creator', 'spoken_rise', 'I chose my path', 'bold white stacked talk shorts', {
    layout: 'phrase', anchor: 'middle', y: 60, fontFamily: 'Open Sans', fontSize: 58, letterSpacing: 0.3,
    lineHeight: 1.14, autoKeyword: true,
    keyword: { endingWords: 2, scale: 1.92, color: '#ffffff', font: 'Montserrat', weight: 700, letterSpacing: -3 },
    fontWeight: 300,
  }),
  spoken('Straight Talk', 'Creator', 'clean', 'so I tried again', 'centred white dialogue reels interview uppercase hook', {
    anchor: 'middle', y: 58, width: 80, maxLines: 2, fontFamily: 'DM Sans', fontWeight: 700, fontSize: 64,
    letterSpacing: -2, strokeWidth: 0, shadowBlur: 0, shadowY: 4,
    keyword: { textCase: 'uppercase', scale: 1.47, color: '#ffffff', letterSpacing: -3.2 }, shadowX: 2,
  }),
  spoken('In My Words', 'Creator', 'spoken_fade', 'I finally did it', 'white italic personal reflection storytime', {
    layout: 'bracket', anchor: 'middle', y: 48, fontFamily: 'Inter', fontSize: 49, italic: true, letterSpacing: -1.2,
    lineHeight: 1.09, autoKeyword: true,
    keyword: { scale: 2.26, italic: false, color: '#ffffff', font: 'Inter', weight: 700, letterSpacing: -4 },
    fontWeight: 700,
  }),
  spoken('Lemon Cut', 'Creator', 'clean', 'three sides to everything', 'yellow solo hook jump cut opener', {
    layout: 'solo', anchor: 'middle', y: 49, fontFamily: 'DM Sans', fontWeight: 500, fontSize: 115,
    letterSpacing: -4.3, color: '#ffff95', strokeWidth: 0, shadowBlur: 6, shadowY: 2,
  }),
  spoken('Flash Frame', 'Creator', 'impact_slam', 'plot twist', 'urgent red short hook punch', {
    ...paper('#cf142e', '#fffdfa', 3), fontFamily: 'Anton', fontWeight: 400, fontSize: 94, textCase: 'uppercase',
    strokeWidth: 0, padding: 18, y: 70, lineHeight: 1.12, letterSpacing: 1, finish: 'plinth', finishColor: '#451023',
    backgroundRadius: 0,
  }),
  spoken('Name Slate', 'Editorial', 'spoken_rise', 'meet the director', 'intro black ivory title card identity', {
    ...paper('#fffde8', '#17161b', 5), fontFamily: 'Raleway', layout: 'bracket', fontSize: 44, strokeWidth: 0,
    padding: 24, letterSpacing: 3.6, lineHeight: 1.18, anchor: 'middle', y: 53, autoKeyword: true,
    keyword: { scale: 2.32, endingWords: 1, color: '#17161b', font: 'Bodoni Moda', weight: 700, letterSpacing: -3, italic: true,
      textCase: 'none' },
    fontWeight: 600, textCase: 'uppercase',
  }),
  spoken('Red Letter', 'Editorial', 'typewriter', 'I saved your message.', 'message upper red quote typing', {
    ...paper('#cb143a', '#fffafa', 4), fontFamily: 'Space Mono', fontWeight: 400, fontSize: 46, anchor: 'top', y: 12,
    width: 78, align: 'left', lineHeight: 1.4, padding: 24, strokeWidth: 0, letterSpacing: -1, backgroundRadius: 0,
  }),
  spoken('Big Picture', 'Editorial', 'spoken_rise', 'the bigger question', 'condensed upper headline explainer', {
    anchor: 'top', y: 9, fontFamily: 'Roboto Condensed', layout: 'phrase', lineHeight: 1.06, fontSize: 49,
    autoKeyword: true,
    keyword: { font: 'Anton', weight: 400, scale: 2.45, textCase: 'uppercase', color: '#ffefda', letterSpacing: 1 },
    fontWeight: 400, letterSpacing: 3.4, textCase: 'uppercase',
  }),
  spoken('Lemon Lines', 'Cinematic', 'clean', 'the face you show', 'butter yellow minimalist dialogue film', {
    fontFamily: 'DM Sans', fontWeight: 500, fontSize: 57, color: '#ffff99', letterSpacing: -2.1, y: 81, shadowBlur: 5,
    strokeWidth: 0, maxLines: 2, lineHeight: 1.2, shadowY: 2,
  }),
  spoken('Off Centre', 'Cinematic', 'spoken_fade', 'we belong here', 'yellow staggered phrase portrait film', {
    anchor: 'middle', y: 51, layout: 'bracket', fontFamily: 'DM Sans', fontWeight: 500, fontSize: 56,
    letterSpacing: -1.9, lineHeight: 1.1, color: '#ffff98', strokeWidth: 0, autoKeyword: true,
    keyword: { scale: 1.91, color: '#ffff98', letterSpacing: -3.8 },
  }),

  spoken('Headroom', 'Creator', 'spoken_fade', 'a little closer to home', 'vlog warm upper talking head voiceover', {
    anchor: 'top', y: 14, fontFamily: 'DM Sans', fontWeight: 700, fontSize: 56, color: '#fff2ce', letterSpacing: -1.9,
    shadowColor: '#382018', strokeColor: '#352016', shadowBlur: 0, shadowX: 2, shadowY: 4, autoKeyword: true,
    lineHeight: 1.32,
    keyword: { plate: '#ffc2da', color: '#36192e', strokeWidth: 0 },
  }),
  spoken('Quick Cuts', 'Creator', 'clean', 'make every second count', 'top single word jump cut reaction minimalist', {
    layout: 'solo', anchor: 'top', y: 16, fontSize: 81, letterSpacing: -2.7, strokeWidth: 3, fontFamily: 'Poppins',
    fontWeight: 800, shadowBlur: 0, shadowY: 5,
  }),
  spoken('Cherry Drop', 'Creator', 'spoken_rise', 'time for a reset', 'berry pink bold hook stacked upper left', {
    layout: 'steps', align: 'left', anchor: 'top', y: 10, fontFamily: 'Lora', fontSize: 52, letterSpacing: -0.5,
    autoKeyword: true,
    keyword: { font: 'Anton', weight: 400, scale: 2.2, color: '#ff526f', textCase: 'uppercase', letterSpacing: 0.4, italic: false },
    fontWeight: 400, italic: true, lineHeight: 1.09,
  }),
  spoken('Morning Mirror', 'Creator', 'smooth_fade', 'Get ready with me', 'routine pink fashion beauty two lines', {
    anchor: 'top', y: 12, layout: 'phrase', fontFamily: 'Great Vibes', fontSize: 86, fontWeight: 400, autoKeyword: true,
    keyword: { font: 'Lilita One', weight: 400, scale: 1.33, color: '#ff92c6', textCase: 'uppercase', letterSpacing: -1.2,
      endingWords: 2 },
    letterSpacing: 0, lineHeight: .98, strokeWidth: 0, shadowColor: '#771744', shadowBlur: 0, shadowY: 4,
  }),
  spoken('Mint Pass', 'Creator', 'mint_tracker', 'here is the trick', 'tracking green active word highlighter tutorial', {
    fontFamily: 'Montserrat', fontWeight: 700, fontSize: 57, strokeWidth: 0, lineHeight: 1.38, highlightActive: true,
    activeColor: '#082a26', y: 76, shadowBlur: 2, shadowColor: '#11131a80', letterSpacing: -1.5,
  }),
  spoken('Split Sprint', 'Creator', 'spoken_rise', 'one step at a time', 'sport shorts pairs orange condensed', {
    layout: 'pairs', fontFamily: 'Barlow Condensed', fontWeight: 800, fontSize: 79, lineHeight: 1.02,
    letterSpacing: 1.3, y: 76, autoKeyword: true,
    keyword: { color: '#ffac56', scale: 1.24, letterSpacing: 3 }, textCase: 'uppercase', italic: true, shadowBlur: 0,
    shadowY: 6,
  }),

  spoken('Cover Line', 'Editorial', 'spoken_fade', 'the city remembers us', 'serif headline stacked red feature', {
    layout: 'steps', fontFamily: 'Libre Baskerville', italic: true, fontWeight: 400, fontSize: 51, autoKeyword: true,
    keyword: { font: 'Bebas Neue', weight: 400, italic: false, scale: 2.3, color: '#ff745b', textCase: 'uppercase',
      letterSpacing: 2.8 },
    letterSpacing: -0.8, lineHeight: 1.11,
  }),
  spoken('Side Column', 'Editorial', 'spoken_rise', 'we took a detour', 'upper left interview pairs story', {
    layout: 'pairs', align: 'left', anchor: 'top', y: 11, fontFamily: 'Lora', fontWeight: 400, fontSize: 54,
    autoKeyword: true,
    keyword: { scale: 1.42, weight: 700, color: '#ffe29c', font: 'Playfair Display', letterSpacing: -0.7 },
    letterSpacing: 0, lineHeight: 1.28, finish: 'margin', finishColor: '#ffe29c', padding: 22,
  }),
  spoken('Proof Sheet', 'Editorial', 'clean', 'read between the lines', 'white paper active word black transcript', {
    ...paper('#fffdfa', '#181722', 10), strokeWidth: 0, padding: 17, fontFamily: 'Space Mono', fontWeight: 400,
    highlightActive: true, inactiveColor: '#706d76', activeColor: '#c32a1d', y: 86, fontSize: 49, letterSpacing: -1,
    lineHeight: 1.47, backgroundRadius: 0,
  }),
  spoken('The Byline', 'Editorial', 'smooth_fade', 'details change everything', 'two fonts fashion cream magazine headline', {
    layout: 'stack', fontFamily: 'Raleway', fontWeight: 300, fontSize: 44, letterSpacing: 4, textCase: 'uppercase',
    autoKeyword: true,
    keyword: { font: 'Cormorant Garamond', weight: 700, italic: true, textCase: 'lowercase', scale: 2.4, color: '#ffe5bc',
      letterSpacing: -2.5 },
    lineHeight: 1.12,
  }),

  spoken('Soft Focus', 'Cinematic', 'smooth_fade', 'we lost track of time', 'italic lowercase montage travel diary', {
    italic: true, fontFamily: 'Lora', fontWeight: 400, textCase: 'lowercase', letterSpacing: -0.6, fontSize: 54, y: 44,
    anchor: 'middle', shadowBlur: 11, strokeWidth: 0, lineHeight: 1.35,
  }),
  spoken('Wide Release', 'Cinematic', 'smooth_fade', 'after the last train', 'wide tracking uppercase two words cinema', {
    layout: 'pairs', fontFamily: 'Barlow Condensed', fontWeight: 600, fontSize: 61, letterSpacing: 9, lineHeight: 1.38,
    textCase: 'uppercase', y: 80, finish: 'rules', padding: 19, finishColor: '#ffdf92',
  }),
  spoken('Last Light', 'Cinematic', 'spoken_fade', 'stay a little longer', 'gold one word slow serif', {
    layout: 'solo', fontFamily: 'Playfair Display', fontWeight: 700, fontSize: 92, color: '#ffdb87', anchor: 'middle',
    y: 68, letterSpacing: -2.6, italic: true, strokeWidth: 0, shadowBlur: 11,
  }),
  spoken('Velour', 'Cinematic', 'blur_reveal', 'until we meet again', 'pink rose italic soft romance', {
    layout: 'pairs', fontFamily: 'Great Vibes', fontWeight: 400, italic: false, fontSize: 98, color: '#ffc8db',
    strokeColor: '#350d26', shadowColor: '#3b102c', y: 78, letterSpacing: 0, strokeWidth: 0, lineHeight: 1.29,
  }),

  spoken('Postscript', 'Handmade', 'underscore', 'that was the plan', 'pen underline handwritten mixed text', {
    fontSize: 58, lineHeight: 1.4, autoKeyword: true,
    keyword: { font: 'Caveat', scale: 1.62, color: '#ffb6d0', weight: 700, letterSpacing: 0 }, fontFamily: 'Quicksand',
    fontWeight: 500, letterSpacing: -0.8,
  }),
  spoken('Sun Sketch', 'Handmade', 'spoken_fade', 'find your sunshine', 'journal warm pen yellow glow chalk', {
    layout: 'stack', fontFamily: 'Kalam', fontSize: 68, color: '#fff5cd', autoKeyword: true,
    keyword: { font: 'Permanent Marker', weight: 400, color: '#ffcf56', scale: 1.34, letterSpacing: 0 },
    fontWeight: 400, letterSpacing: 0.2, tilt: 2,
  }),
  spoken('Laser Tape', 'Playful', 'word_pop', 'read the tiny print', 'green neon word pairs sticker', {
    layout: 'pairs', fontFamily: 'Unbounded', fontWeight: 600, textCase: 'uppercase', lineHeight: 1.47,
    autoKeyword: true,
    keyword: { plate: '#bbff64', color: '#101419', font: 'Archivo Black', weight: 400, scale: 1.13, letterSpacing: -1 },
    strokeWidth: 0, fontSize: 51, letterSpacing: -1, tilt: 2,
  }),
  spoken('Bass Cut', 'Playful', 'impact_slam', 'wait for the beat', 'single word punch music impact', {
    layout: 'solo', fontFamily: 'Anton', fontWeight: 400, fontSize: 129, textCase: 'uppercase', anchor: 'middle',
    y: 63, color: '#8ff5ff', strokeWidth: 4, strokeColor: '#191436', shadowColor: '#8143e6', shadowBlur: 0, shadowX: 0,
    shadowY: 0, letterSpacing: 2, finish: 'speed', finishColor: '#7747d8',
  }),

  spoken('Room to Breathe', 'Creator', 'spoken_fade', 'it feels like home', 'spaced words minimalist upper storytime', {
    layout: 'spread', anchor: 'top', y: 19, fontFamily: 'Raleway', fontWeight: 300, fontSize: 48, color: '#fff5d9',
    lineHeight: 1.38, width: 84, letterSpacing: 2.3, strokeWidth: 1,
  }),
  spoken('Night Dispatch', 'Editorial', 'typewriter', 'the city wakes up', 'typewriter print documentary reveal', {
    layout: 'pairs', fontFamily: 'Space Mono', fontWeight: 400, fontSize: 46, align: 'left', y: 85, autoKeyword: true,
    keyword: { italic: true, color: '#efbe87', scale: 1.32, font: 'Libre Baskerville', weight: 400, letterSpacing: 0 },
    letterSpacing: -1.4, lineHeight: 1.27,
  }),
  spoken('Sodium Lights', 'Cinematic', 'smooth_fade', 'after hours', 'gold amber glow soft title night', {
    color: '#fff6cf', glow: true, glowColor: '#ff9a3488', glowBlur: 12, fontFamily: 'Bodoni Moda',
    textCase: 'uppercase', fontSize: 61, letterSpacing: 4.6, y: 69, strokeWidth: 0, fontWeight: 700, shadowY: 6,
  }),

  t('Headliner', 'Creator', 'impact_slam', 'this changes everything', {
    fontFamily: 'Anton', fontWeight: 400, fontSize: 103, textCase: 'uppercase', strokeWidth: 4,
    keyword: { color: '#ffd84d', scale: 1.34, letterSpacing: 1, endingWords: 1 }, letterSpacing: 0.3, lineHeight: 1.07,
    layout: 'phrase', shadowBlur: 0, shadowY: 6,
  }),
  t('Studio Pill', 'Creator', 'glide_pill', 'follow every single word', {
    fontFamily: 'Nunito', fontWeight: 800, fontSize: 70,
    keyword: {}, autoKeyword: false, activeColor: '#ffffff', letterSpacing: -1.8, lineHeight: 1.29, shadowBlur: 6,
  }),
  t('Tower', 'Creator', 'card_toss', 'build your own empire', {
    fontFamily: 'Montserrat', fontWeight: 700, fontSize: 53, textCase: 'uppercase', layout: 'stack', lineHeight: 1.08,
    keyword: { color: '#c8ff4d', scale: 2.55, font: 'Bebas Neue', weight: 400, letterSpacing: 2.6 }, y: 66,
    letterSpacing: 1.2,
  }),
  t('Block Party', 'Creator', 'block_beat', 'stop scrolling right now', {
    fontFamily: 'Archivo Black', fontWeight: 400, fontSize: 70, textCase: 'uppercase', strokeWidth: 2,
    keyword: { scale: 1.08 }, letterSpacing: -2, lineHeight: 1.32, shadowBlur: 0, shadowY: 5,
  }),
  t('Magazine', 'Editorial', 'editorial_rise', 'the quiet art of focus', {
    fontFamily: 'Libre Baskerville', fontWeight: 400, fontSize: 60, lineHeight: 1.19, shadowBlur: 24,
    keyword: { italic: false, color: '#f4c7a1', scale: 1.86, font: 'Abril Fatface', weight: 400, letterSpacing: -2 },
    letterSpacing: -1.4, layout: 'stack',
  }),
  t('Two Voice', 'Editorial', 'swell', 'design is how it works', {
    fontFamily: 'Inter', fontWeight: 500, fontSize: 52, textCase: 'lowercase', letterSpacing: -1.4,
    keyword: { font: 'Bodoni Moda', italic: true, weight: 700, scale: 1.8, color: '#ffffff', letterSpacing: -2.3 },
    layout: 'stack', lineHeight: 1.16, y: 72,
  }),
  t('Plate', 'Editorial', 'sweep_bar', 'three things nobody tells you', {
    fontFamily: 'Roboto Condensed', fontWeight: 700, fontSize: 67, background: true, backgroundColor: '#f2efe8',
    backgroundOpacity: 1, color: '#141414', inactiveColor: '#141414', shadow: false, backgroundRadius: 0, padding: 20,
    keyword: { color: '#d63a1f', font: 'Anton', weight: 400, scale: 1.11, letterSpacing: 0.6 }, letterSpacing: 0.8,
    textCase: 'uppercase', lineHeight: 1.17, align: 'left',
  }),
  t('Marker Notes', 'Handmade', 'marker_swipe', 'here is the real secret', {
    fontFamily: 'Kalam', fontWeight: 700, fontSize: 78, lineHeight: 1.44, tilt: 2.5,
    keyword: { scale: 1.19 }, letterSpacing: 0.2,
  }),
  t('Annotate', 'Handmade', 'circle_it', 'pay attention to this', {
    fontFamily: 'Quicksand', fontWeight: 700, fontSize: 66, lineHeight: 1.31, maxLines: 3,
    keyword: { font: 'Permanent Marker', weight: 400, scale: 1.28, letterSpacing: 0 }, letterSpacing: -1.2, layout: 'phrase',
  }),
  t('Journal', 'Handmade', 'handwritten', 'little moments matter most', {
    fontFamily: 'Caveat', fontWeight: 700, fontSize: 101, lineHeight: 1.13,
    keyword: { color: '#ffd9a0', scale: 1.04, font: 'Kalam', weight: 700, letterSpacing: 0.5 }, letterSpacing: 0,
    align: 'left', tilt: 1.2,
  }),
  t('Underlined', 'Handmade', 'underscore', 'one habit worth keeping', {
    fontFamily: 'Barlow Condensed', fontWeight: 600, fontSize: 78,
    keyword: { color: '#ffd84d', font: 'Barlow Condensed', weight: 800, scale: 1.19, letterSpacing: 1.2, italic: true },
    letterSpacing: 0.9, lineHeight: 1.29, textCase: 'uppercase',
  }),
  t('Title Card', 'Cinematic', 'air_kerning', 'somewhere far from here', {
    fontFamily: 'Cormorant Garamond', fontWeight: 700, fontSize: 75, textCase: 'uppercase', letterSpacing: 6,
    keyword: { color: '#e9d8b4', scale: 1.22, letterSpacing: 10 }, y: 84, lineHeight: 1.28, layout: 'pairs',
  }),
  t('Dream Haze', 'Cinematic', 'liquid_focus', 'everything felt different', {
    fontFamily: 'Instrument Serif', fontWeight: 400, fontSize: 95, glow: true, glowColor: '#ffffff66', glowBlur: 13,
    keyword: { italic: true, font: 'Playfair Display', weight: 700, scale: 1.03, letterSpacing: -2 }, letterSpacing: 1,
    layout: 'pairs',
  }),
  t('Afterimage', 'Cinematic', 'echo_trail', 'never look back again', {
    fontFamily: 'Bebas Neue', fontWeight: 400, fontSize: 116, textCase: 'uppercase',
    keyword: { color: '#ff6a3d', scale: 1.26, letterSpacing: 4 }, letterSpacing: 2.7, lineHeight: 1.04,
    layout: 'pairs',
  }),
  t('Signal', 'Cinematic', 'chroma_snap', 'the future is loud', {
    fontFamily: 'Unbounded', fontWeight: 800, fontSize: 58, textCase: 'uppercase',
    keyword: { scale: 1.19 }, letterSpacing: -1.7, finish: 'press', finishColor: '#13c9fa', strokeColor: '#ed1959',
    lineHeight: 1.24,
  }),
  t('Bubblegum', 'Playful', 'jelly_drop', 'oh wow that is wild', {
    fontFamily: 'Lilita One', fontWeight: 400, fontSize: 94, strokeWidth: 7, strokeColor: '#3b1d5e', tilt: 3,
    shadowColor: '#3b1d5e', shadowBlur: 0, shadowY: 9,
    keyword: { color: '#ff8fd0', scale: 1.2, letterSpacing: 1.5 }, letterSpacing: -0.8, lineHeight: 1.17,
    color: '#fff0be',
  }),
  t('Arcade', 'Playful', 'cipher', 'level up your videos', {
    fontFamily: 'Press Start 2P', fontWeight: 400, fontSize: 45, textCase: 'uppercase', glow: true,
    glowColor: '#2bffb399', glowBlur: 10,
    keyword: { color: '#2bffb3', scale: 1.14 }, letterSpacing: 0, lineHeight: 1.56, layout: 'pairs',
  }),
  t('Pop Up 3D', 'Playful', 'depth_build', 'make it stand out', {
    fontFamily: 'Archivo Black', fontWeight: 400, fontSize: 84, textCase: 'uppercase', strokeWidth: 3,
    strokeColor: '#2039a8',
    keyword: { color: '#ff7644', scale: 1.18 }, letterSpacing: -3, color: '#fff1ca', finish: 'relief',
    finishColor: '#2039a8', lineHeight: 1.18,
  }),
  t('Neon Flood', 'Playful', 'outline_flood', 'turn the volume up', {
    fontFamily: 'Barlow Condensed', fontWeight: 800, fontSize: 93, textCase: 'uppercase', autoKeyword: false,
    letterSpacing: 2.6, italic: true, lineHeight: 1.13, layout: 'pairs',
  }),

  spoken('In Frame', 'Creator', 'viewfinder', 'Keep your eyes here', 'focus brackets camera blur', {
    fontFamily: 'Inter', fontWeight: 700, fontSize: 69, letterSpacing: -2, lineHeight: 1.38, y: 72,
    shadowBlur: 4, strokeWidth: 1,
  }),
  spoken('Turnover', 'Creator', 'rolling_label', 'Make space for play', 'violet rotating word label', {
    fontFamily: 'Poppins', fontWeight: 600, fontSize: 63, letterSpacing: -2, strokeWidth: 0, lineHeight: 1.42,
    autoKeyword: true, keyword: { endingWords: 1, plate: '#7344dc', font: 'Montserrat', weight: 800, scale: 1.1 },
  }),
  spoken('Green Pencil', 'Editorial', 'proof_mark', 'a different perspective', 'highlighter green print cover', {
    ...paper('#fff9ea', '#161718', 0), layout: 'phrase', autoKeyword: true, fontFamily: 'Inter', fontWeight: 500,
    fontSize: 43, letterSpacing: 2.5, textCase: 'uppercase', lineHeight: 1.24, strokeWidth: 0, padding: 30,
    keyword: { font: 'Bodoni Moda', weight: 700, italic: true, textCase: 'none', scale: 2.04, letterSpacing: -3 },
  }),
  spoken('Front Page', 'Editorial', 'press_run', 'the morning edition', 'newspaper red masthead', {
    ...paper('#fff4e1', '#211514', 0), fontFamily: 'Libre Baskerville', fontWeight: 400, fontSize: 46,
    align: 'left', autoKeyword: true, layout: 'stack', padding: 26, lineHeight: 1.32, strokeWidth: 0,
    keyword: { font: 'Abril Fatface', weight: 400, scale: 2.1, letterSpacing: -2, color: '#aa1b14', endingWords: 1 },
  }),
  spoken('Gilt', 'Cinematic', 'satin', 'the summer we met', 'gold script wedding film romance', {
    fontFamily: 'Raleway', fontWeight: 600, fontSize: 42, letterSpacing: 5, textCase: 'uppercase',
    layout: 'bracket', y: 64, autoKeyword: true, strokeWidth: 0, lineHeight: 1.27,
    keyword: { font: 'Great Vibes', weight: 400, scale: 2.5, textCase: 'none', letterSpacing: 0, color: '#ffd184' },
  }),
  spoken('Daybook', 'Handmade', 'brush_accent', 'remember this feeling', 'handwritten orange pen diary', {
    ...paper('#fff5df', '#24402f', 0), fontFamily: 'Montserrat', fontWeight: 700, fontSize: 47,
    textCase: 'uppercase', letterSpacing: 1.6, lineHeight: 1.25, padding: 28, layout: 'steps',
    autoKeyword: true, strokeWidth: 0,
    keyword: { font: 'Great Vibes', weight: 400, textCase: 'none', letterSpacing: 0, scale: 2.24, endingWords: 1 },
  }),
  spoken('Blue Pencil', 'Handmade', 'side_note', 'tried and tested', 'cyan marker check doodle', {
    layout: 'pairs', fontFamily: 'Permanent Marker', fontWeight: 400, fontSize: 72, tilt: 4,
    lineHeight: 1.48, autoKeyword: true, color: '#8af4ed', keyword: { endingWords: 1, color: '#ffffff' },
  }),
  spoken('Matinee', 'Playful', 'marquee', 'one more show', 'retro cinema butter blue', {
    fontFamily: 'Lilita One', fontWeight: 400, fontSize: 101, color: '#ffedbd', strokeColor: '#1739a5', strokeWidth: 4,
    finish: 'relief', finishColor: '#1739a5', tilt: 2, autoKeyword: true, keyword: { endingWords: 1, scale: 1.22 },
  }),
  spoken('Soft Serve', 'Playful', 'rubber_type', 'a little scoop', 'inflated spring ice cream', {
    layout: 'phrase', autoKeyword: true, fontFamily: 'Lora', fontWeight: 400, italic: true, fontSize: 57,
    color: '#fff8e7', lineHeight: 1.08, strokeWidth: 0, shadowBlur: 0, shadowColor: '#112855', shadowY: 6,
    keyword: { font: 'Lilita One', weight: 400, scale: 2.35, color: '#9adbf5', italic: false, endingWords: 1 },
  }),
  spoken('Boardwalk', 'Playful', 'arch', 'hello sunshine', 'coastal curved vintage', {
    fontFamily: 'Abril Fatface', fontWeight: 400, fontSize: 96, letterSpacing: -1, y: 64, color: '#fff4be',
    strokeWidth: 1, strokeColor: '#a12e22', finish: 'relief', finishColor: '#a12e22', layout: 'pairs',
  }),
  spoken('Rush Hour', 'Creator', 'whip_pan', 'Start the clock', 'fast sport streak speed', {
    fontFamily: 'Barlow Condensed', fontWeight: 800, italic: true, fontSize: 101, letterSpacing: .8, y: 68,
    textCase: 'uppercase', color: '#fff5cc', finish: 'speed', finishColor: '#cf3517', shadowBlur: 0,
  }),
  spoken('Interference', 'Artistic', 'tape_tear', 'lost signal', 'glitch scan rgb split', {
    ...paper('#101014', '#faf8e8', 0), fontFamily: 'Unbounded', fontWeight: 800, textCase: 'uppercase',
    fontSize: 69, letterSpacing: -2, strokeWidth: 0, padding: 21, y: 55,
  }),
  spoken('Chorus', 'Artistic', 'echo_stack', 'again and again', 'repeater outline stacked', {
    fontFamily: 'Anton', fontWeight: 400, fontSize: 106, textCase: 'uppercase', lineHeight: 1.12,
    autoKeyword: true, anchor: 'middle', y: 52, strokeWidth: 0, keyword: { color: '#c6a2ff', endingWords: 1 },
  }),
  spoken('Last Call', 'Artistic', 'split_flap', 'next stop home', 'departure tiles flip board airport', {
    fontFamily: 'Space Mono', fontWeight: 700, textCase: 'uppercase', fontSize: 75, layout: 'pairs', lineHeight: 1.25,
    color: '#ffe6a3', strokeWidth: 0, shadow: false, y: 68,
  }),
  spoken('Night Scan', 'Artistic', 'dot_matrix', 'enter the void', 'pixel led grid terminal dots', {
    fontFamily: 'Press Start 2P', fontWeight: 400, fontSize: 44, letterSpacing: 4, layout: 'stack',
    color: '#ff7056', lineHeight: 1.55, glow: true, glowColor: '#f5251255', glowBlur: 12, strokeWidth: 0,
    autoKeyword: true, keyword: { endingWords: 1, scale: 1.56, color: '#ffead2' },
  }),
  spoken('Loose Type', 'Artistic', 'drop_set', 'fall into place', 'gravity loose letters bounce', {
    fontFamily: 'Archivo Black', fontWeight: 400, fontSize: 82, color: '#151518', letterSpacing: -3, tilt: 4,
    strokeWidth: 5, strokeColor: '#fffced', shadowColor: '#151518', shadowBlur: 0, shadowY: 7,
  }),
  spoken('Acid Wash', 'Artistic', 'ink_lens', 'move in circles', 'optic ink mask circle', {
    fontFamily: 'Bodoni Moda', fontWeight: 700, fontSize: 93, letterSpacing: -3, lineHeight: 1.12,
    textCase: 'lowercase', color: '#e4bcff', autoKeyword: true, keyword: { italic: true, color: '#fffdf5' },
  }),
  spoken('Concertina', 'Artistic', 'fold_in', 'open the door', 'paper folding condensed', {
    ...paper('#ed4328', '#fff4d6', 0), fontFamily: 'Bebas Neue', fontWeight: 400, fontSize: 125, letterSpacing: 4,
    layout: 'pairs', lineHeight: .98, align: 'left', padding: 24, strokeWidth: 0, y: 65,
  }),
  spoken('Snap Type', 'Artistic', 'spring_track', 'watch it click', 'kinetic elastic tracking', {
    fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 77, letterSpacing: -3, anchor: 'middle', y: 51,
    color: '#cdfc36', layout: 'spread', strokeWidth: 0, shadowBlur: 0, shadowY: 5,
  }),

  edition('Cut & Paste', 'Paper & collage', 'card_toss', 'break the rules', 'zine punk streetwear magazine ransom cutout', {
    artwork: 'ransom', color: '#1c1327', inactiveColor: '#1c1327', fontFamily: 'Barlow Condensed', fontWeight: 800,
    fontSize: 81, textCase: 'uppercase', lineHeight: 1.42, tilt: 4, shadow: false,
    keyword: { font: 'Permanent Marker', color: '#171426', scale: 1.07, weight: 400, letterSpacing: 0.4 },
    letterSpacing: 1.5,
  }),
  edition('Study Break', 'Paper & collage', 'handwritten', 'one more chapter', 'study vlog notes journal school booktok', {
    artwork: 'notebook', ...paper('#fff9e4', '#243c70'), fontFamily: 'Kalam', fontWeight: 400, fontSize: 79,
    padding: 40, lineHeight: 1.32,
    keyword: { color: '#a8294d', font: 'Kalam', weight: 700, scale: 1.13, letterSpacing: 0 }, letterSpacing: 0,
  }),
  edition('Love Letter', 'Paper & collage', 'smooth_fade', 'still thinking of you', 'romance wedding diary coquette soft heart', {
    artwork: 'valentine', ...paper('#ffe0e6', '#78223f', 28), fontFamily: 'Playfair Display', fontWeight: 700,
    fontSize: 72,
    keyword: { italic: false, color: '#be1746', scale: 1.42, font: 'Great Vibes', weight: 400, letterSpacing: 0 },
    letterSpacing: -1.8, lineHeight: 1.24,
  }),
  edition('Rubber Stamp', 'Paper & collage', 'impact_slam', 'final warning', 'grunge print protest industrial bold', {
    artwork: 'stamp', fontFamily: 'Barlow Condensed', fontWeight: 800, fontSize: 88, textCase: 'uppercase',
    letterSpacing: 1.8, lineHeight: 1.14, color: '#ffe5bd',
    keyword: { color: '#ff7359', scale: 1.14 }, y: 71,
  }),

  edition('Root Access', 'Retro tech', 'terminal', 'system online', 'hacker code computer dev tutorial green crt', {
    artwork: 'terminal', ...paper('#041b12', '#85ffb5', 10), fontFamily: 'Space Mono', fontWeight: 700, fontSize: 57,
    letterSpacing: 0, textCase: 'uppercase', align: 'left',
    keyword: { color: '#defdb2' }, glow: true, glowColor: '#55ff9955', lineHeight: 1.28, glowBlur: 8,
  }),
  edition('Popup Window', 'Retro tech', 'iris_open', 'are you sure?', 'y2k old web glitch browser pixel meme', {
    artwork: 'desktop', ...paper('#eeeaff', '#231646', 0), fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 62,
    keyword: { color: '#5531c7', font: 'Space Mono', weight: 700, scale: 0.98, letterSpacing: -2.2 }, padding: 32,
    letterSpacing: -1.8, lineHeight: 1.3,
  }),
  edition('Blue Bubble', 'Retro tech', 'typewriter', 'wait for me', 'messages text bubble dm storytime chat blue', {
    artwork: 'chat', ...paper('#1355dd', '#ffffff', 60), fontFamily: 'Nunito', fontWeight: 400, fontSize: 63,
    align: 'left', x: 48, width: 76, autoKeyword: false, padding: 35, letterSpacing: -0.6, lineHeight: 1.24,
    backgroundRadius: 54,
  }),
  edition('Camcorder', 'Retro tech', 'chroma_snap', 'summer replay', 'vhs rewind film analog rec camera vlog', {
    artwork: 'tape', fontFamily: 'Space Mono', fontWeight: 400, fontSize: 55, letterSpacing: 2.2,
    textCase: 'uppercase', strokeWidth: 2,
    keyword: { color: '#fef28a' }, y: 84, lineHeight: 1.35, shadowBlur: 1,
  }),

  edition('Boarding Pass', 'Travel', 'shutter_blinds', 'next stop tokyo', 'airport plane ticket trip city itinerary', {
    artwork: 'ticket', ...paper('#f3ede3', '#222338', 10), fontFamily: 'Roboto Condensed', fontWeight: 700,
    fontSize: 67, letterSpacing: 1.8, textCase: 'uppercase',
    keyword: { color: '#be3717', font: 'Space Mono', weight: 700, scale: 0.93, letterSpacing: 1 }, lineHeight: 1.21,
  }),
  edition('Air Mail', 'Travel', 'editorial_rise', 'wish you were here', 'postcard holiday letter vacation abroad', {
    artwork: 'postcard', ...paper('#fff5df', '#24345d', 0), fontFamily: 'Caveat', fontWeight: 700, fontSize: 83,
    padding: 40,
    keyword: { font: 'Lora', weight: 400, italic: true, color: '#aa382e', scale: 0.86, letterSpacing: -1.2 },
    letterSpacing: 0, lineHeight: 1.19,
  }),
  edition('Scenic Route', 'Travel', 'slide_up', 'take the detour', 'road trip highway sign directions outdoors', {
    artwork: 'sign', ...paper('#075849', '#ffffff', 19), fontFamily: 'Open Sans', fontWeight: 600, fontSize: 64,
    align: 'left', padding: 36,
    keyword: { color: '#ffec87', scale: 1.1 }, letterSpacing: -1.2, lineHeight: 1.3,
  }),
  edition('True North', 'Travel', 'air_kerning', 'beyond the ridge', 'hiking luxury documentary nature minimal adventure', {
    artwork: 'compass', fontFamily: 'Bodoni Moda', fontWeight: 700, fontSize: 71, textCase: 'uppercase',
    letterSpacing: 4,
    keyword: { color: '#ffe2a0', font: 'Cormorant Garamond', weight: 700, scale: 1.27, letterSpacing: 2.4 }, y: 72,
    lineHeight: 1.21,
  }),

  edition('Photo Finish', 'Sports & gaming', 'seam_join', 'full throttle', 'motorsport racing cars f1 speed', {
    artwork: 'finish', ...paper('#ff522c', '#160e0c', 0), fontFamily: 'Barlow Condensed', fontWeight: 800,
    fontSize: 96, textCase: 'uppercase',
    keyword: { color: '#fffbea', scale: 1.19 }, lineHeight: 1.06, y: 76, letterSpacing: 0.6, italic: true,
  }),
  edition('Varsity', 'Sports & gaming', 'punch_in', 'home team', 'basketball college jersey baseball gym workout', {
    artwork: 'varsity', fontFamily: 'Archivo Black', fontWeight: 400, fontSize: 76, color: '#ffe29b',
    textCase: 'uppercase', strokeWidth: 7, strokeColor: '#15234e', shadowColor: '#fa7154', shadowY: 11, shadowBlur: 0,
    keyword: { color: '#fffdf7', letterSpacing: 0.5, scale: 1.13 }, letterSpacing: -2.7, finish: 'relief',
    finishColor: '#15234e', lineHeight: 1.22,
  }),
  edition('Combo Meter', 'Sports & gaming', 'jelly_drop', 'perfect combo', 'esports gaming arcade stream hud health bar', {
    artwork: 'combo', fontFamily: 'Lilita One', fontWeight: 400, fontSize: 85, textCase: 'uppercase', strokeWidth: 5,
    strokeColor: '#101125',
    keyword: { color: '#a6ff3d', font: 'Press Start 2P', weight: 400, scale: 0.65, letterSpacing: 0.4 }, y: 76,
    letterSpacing: 1.8, tilt: 3,
  }),
  edition('Match Point', 'Sports & gaming', 'stagger', 'what a save', 'football score replay highlight soccer tennis broadcast', {
    artwork: 'score', ...paper('#201650', '#ffffff', 0), fontFamily: 'Space Mono', fontWeight: 700, fontSize: 58,
    align: 'left', textCase: 'uppercase', letterSpacing: -1.2,
    keyword: { color: '#34ffcd', font: 'Barlow Condensed', weight: 800, scale: 1.24, letterSpacing: 1 }, y: 87,
    lineHeight: 1.31,
  }),

  edition('Soundcheck', 'Music & lyrics', 'sing_along', 'feel the bass', 'karaoke audio podcast rhythm club spectrum', {
    artwork: 'equalizer', fontFamily: 'Anton', fontWeight: 400, fontSize: 94, textCase: 'uppercase', strokeWidth: 3,
    strokeColor: '#140d33', letterSpacing: 0.5, y: 75, autoKeyword: false, layout: 'pairs', lineHeight: 1.09,
  }),
  edition('Needle Drop', 'Music & lyrics', 'smooth_fade', 'on repeat', 'vinyl jazz lofi playlist record soul', {
    artwork: 'vinyl', ...paper('#271713', '#ffe6c6', 100), fontFamily: 'Abril Fatface', fontWeight: 400, fontSize: 76,
    keyword: { color: '#ffac7a', italic: true, font: 'Libre Baskerville', weight: 400, scale: 0.87, letterSpacing: -0.9 },
    padding: 32, letterSpacing: -1.7, lineHeight: 1.21,
  }),
  edition('Backstage', 'Music & lyrics', 'block_beat', 'one more song', 'festival concert wristband tour band pass', {
    artwork: 'wristband', ...paper('#181324', '#ffffff', 0), fontFamily: 'Bebas Neue', fontWeight: 400, fontSize: 84,
    textCase: 'uppercase', letterSpacing: 6, autoKeyword: false, lineHeight: 1.18,
  }),
  edition('Cherry Ribbon', 'Paper & collage', 'spoken_rise', 'cherry season', 'food review red brush upper banner', {
    artwork: 'ribbon', fontFamily: 'Lilita One', fontWeight: 400, fontSize: 76, layout: 'subtitle', anchor: 'top',
    y: 13, align: 'left', letterSpacing: 0.4, shadow: false, autoKeyword: false, lineHeight: 1.12,
  }),
  edition('Wishing Hour', 'Travel', 'smooth_fade', 'a little magic', 'stars vlog sparkle italic travel diary', {
    artwork: 'twinkle', fontFamily: 'Great Vibes', fontWeight: 400, italic: false, fontSize: 96, layout: 'subtitle',
    anchor: 'middle', y: 39, color: '#fffcf3', autoKeyword: false, shadowColor: '#181429', letterSpacing: 0,
    lineHeight: 1.29,
  }),
  edition('Talk Back', 'Paper & collage', 'smooth_fade', 'What if we tried?', 'speech bubble comic dialogue', {
    ...paper('#fffee9', '#21152b', 44), artwork: 'speech', fontFamily: 'Nunito', fontWeight: 800, anchor: 'top', y: 18,
    width: 74, padding: 32, fontSize: 58, layout: 'subtitle', autoKeyword: false, letterSpacing: -1.1,
    lineHeight: 1.21,
  }),
  edition('Point Card', 'Editorial', 'spoken_fade', '1 Make a plan', 'number list explainer step chapter burgundy', {
    artwork: 'point', layout: 'subtitle', anchor: 'middle', y: 45, align: 'left', width: 81, fontSize: 48,
    fontFamily: 'Poppins', fontWeight: 600, background: true, backgroundColor: '#510f26', backgroundOpacity: .82,
    backgroundRadius: 16, padding: 24, autoKeyword: false, shadow: false, letterSpacing: -1.2, lineHeight: 1.37,
  }),
  edition('Look It Up', 'Retro tech', 'spoken_fade', 'where to start', 'search bar query tutorial browser', {
    artwork: 'finder', ...paper('#fffdf6', '#211f30', 60), fontFamily: 'Open Sans', fontWeight: 600, fontSize: 45,
    autoKeyword: false, padding: 19, layout: 'subtitle', letterSpacing: -0.7, lineHeight: 1.28,
  }),
  edition('Paste Up', 'Paper & collage', 'spoken_rise', 'make it yours', 'rough torn paper orange ink print', {
    artwork: 'torn', fontFamily: 'Anton', fontWeight: 400, fontSize: 77, letterSpacing: 0.5, color: '#2a1624',
    shadow: false,
    keyword: { color: '#b53416', font: 'Permanent Marker', weight: 400, scale: 1.07, letterSpacing: 0 },
    layout: 'subtitle', lineHeight: 1.17, textCase: 'uppercase',
  }),
  edition('Starfall', 'Music & lyrics', 'tidal', 'under your spell', 'dreamy pop kpop synth celestial orbit stars ethereal', {
    artwork: 'orbit', fontFamily: 'Instrument Serif', fontWeight: 400, fontSize: 85, textCase: 'lowercase', y: 69,
    glow: true, glowColor: '#be87ff99', glowBlur: 14,
    keyword: { italic: true, color: '#ffdaff', scale: 0.98, font: 'Bodoni Moda', weight: 700, letterSpacing: -1.7 },
    letterSpacing: 0.7, lineHeight: 1.28,
  }),
];

// ---------------------------------------------------------------------------
// Tiered lockups: a small lead-in, one huge hero word, a small trailer.
// Sizes, overlaps and colours are measured from the reference recordings.
// ---------------------------------------------------------------------------
type Tier = Lockup['hero'];
const tier = (font: string, weight: number, size: number, o: Partial<Tier> = {}): Tier =>
  ({ font, weight, size, tracking: 0, align: 'center', ...o });
const lockStyle = (lockup: Lockup, o: Partial<CaptionStyle> = {}): Partial<CaptionStyle> => ({
  layout: 'lockup', lockup, fontFamily: lockup.hero.font, fontWeight: lockup.hero.weight, fontSize: 96,
  lineHeight: 1, letterSpacing: 0, width: 82, padding: 8, y: 66, anchor: 'middle', autoKeyword: true,
  strokeWidth: 0, shadowColor: '#00000080', shadowBlur: 22, shadowY: 5, ...o,
});
const lock = (name: string, category: TemplateCategory, animationId: string, sample: string, tags: string,
  lockup: Lockup, o: Partial<CaptionStyle> = {}): Template =>
  ({ ...t(name, category, animationId, sample, lockStyle(lockup, o)), tags: 'lockup tiered ' + tags });

const grotesk = (size: number, o: Partial<Tier> = {}) => tier('Inter Tight', 800, size, { tracking: -.037, ...o });
const aside = (size: number, o: Partial<Tier> = {}) => tier('Inter Tight', 700, size, { italic: true, tracking: -.035, ...o });

const LOCKUPS: Template[] = [
  lock('Staircase', 'Creator', 'word_cut', 'who believed in me', 'creator bold italic', {
    lead: aside(.52, { align: 'start' }), hero: grotesk(1.6, { leading: .86, overlap: -.06 }),
    tail: aside(.52, { align: 'end', overlap: -.25 }), fit: .84,
  }),
  lock('Butter Hero', 'Creator', 'word_cut', 'every single person', 'yellow tight minimal', {
    lead: tier('Jost', 500, .5, { align: 'start', tracking: -.04 }),
    hero: tier('Jost', 500, 1.7, { tracking: -.07, leading: .84, overlap: -.04 }),
    tail: tier('Jost', 500, .5, { align: 'end', tracking: -.04, overlap: -.1 }), fit: .8,
  }, { color: '#fdfb98', inactiveColor: '#fdfb98', shadowBlur: 10, shadowY: 2 }),
  lock('Tight Stack', 'Creator', 'lockup_pop', 'and I lied to my', 'talking head heavy', {
    lead: grotesk(.6), hero: grotesk(1.6, { leading: .82, overlap: -.05 }),
    tail: grotesk(.6, { align: 'end', overlap: -.08 }), fit: .74,
  }),
  lock('Red Motion', 'Cinematic', 'lockup_pop', 'this is MOTION in action', 'serif condensed red', {
    lead: tier('Instrument Serif', 400, .62, { italic: true, align: 'start' }),
    hero: tier('Anton', 400, 1.9, { textCase: 'uppercase', color: '#e5173f', leading: .98, overlap: -.04, tracking: .005 }),
    tail: tier('Instrument Serif', 400, .62, { italic: true, align: 'end', overlap: -.1 }), fit: .82,
  }),
  lock('Spark', 'Editorial', 'lockup_pop', 'find the SPARK in you', 'italic serif yellow', {
    lead: tier('Instrument Serif', 400, .68, { italic: true, align: 'start' }),
    hero: tier('Montserrat', 800, 1.3, { textCase: 'uppercase', color: '#ffe14a', tracking: -.02, overlap: -.02 }),
    tail: tier('Instrument Serif', 400, .68, { italic: true, align: 'end', overlap: -.06 }), fit: .7,
  }),
  lock('Magenta Loud', 'Creator', 'lockup_pop', 'people who genuinely think', 'magenta giant', {
    lead: grotesk(.56), hero: grotesk(1.9, { color: '#e0107a', tracking: -.044, leading: .9, overlap: -.015 }),
    tail: grotesk(.56, { overlap: -.18 }), fit: .86,
  }),
  lock('Marquee Script', 'Handmade', 'lockup_pop', 'hello and WELCOME my friends', 'script over condensed yellow', {
    lead: tier('Anton', 400, .55, { textCase: 'uppercase', color: '#ffd52e' }),
    hero: tier('Anton', 400, 1.7, { textCase: 'uppercase', color: '#ffd52e', leading: 1, overlap: .02, glow: '#ffb80066' }),
    tail: tier('Pinyon Script', 400, .95, { overlap: -.02, leading: 1.1 }), fit: .78,
  }),
  lock('Lime Light', 'Playful', 'lockup_settle', 'bring more SUNLIGHT to life', 'lime glow stacked', {
    lead: tier('Montserrat', 800, .55, { tracking: -.02 }),
    hero: tier('Montserrat', 800, 1.5, { textCase: 'uppercase', color: '#d9ff52', tracking: -.035, overlap: .02, glow: '#c8ff2e99' }),
    tail: tier('Montserrat', 800, .55, { tracking: -.02, overlap: .06 }), fit: .68,
  }),
  lock('Gold Rush', 'Cinematic', 'lockup_pop', 'make it COUNT today', 'gold gradient serif', {
    lead: tier('Cormorant Garamond', 700, .6, { textCase: 'uppercase', tracking: .06 }),
    hero: tier('Bodoni Moda', 700, 1.5, { textCase: 'uppercase', fill: 'linear-gradient(180deg,#fff3c4 8%,#f4c55a 48%,#a8701c 78%,#ffe39a)', overlap: -.02, leading: 1.05 }),
    tail: tier('Cormorant Garamond', 700, .6, { textCase: 'uppercase', tracking: .06, overlap: -.08 }), fit: .72,
  }),
];
TEMPLATES.push(...LOCKUPS);

// Same ids and motion as before; only the typography changes.
const UPGRADES: Record<string, Partial<CaptionStyle>> = {
  tpl_in_my_words: lockStyle({
    lead: aside(.52, { align: 'start' }), hero: grotesk(1.65, { leading: .9, overlap: -.01 }),
    tail: aside(.52, { align: 'end', overlap: -.24 }), fit: .8,
  }),
  tpl_main_take: lockStyle({
    lead: tier('Inter Tight', 700, .52, { tracking: -.03, align: 'start' }), hero: grotesk(1.6, { leading: .86, overlap: -.02 }),
    tail: tier('Inter Tight', 700, .52, { tracking: -.03, align: 'end' }), fit: .82,
  }),
  tpl_cherry_drop: lockStyle({
    lead: tier('Instrument Serif', 400, .7, { italic: true, align: 'start' }),
    hero: tier('Anton', 400, 1.9, { textCase: 'uppercase', color: '#ff4d68', leading: .98, overlap: -.04 }),
    tail: tier('Instrument Serif', 400, .7, { italic: true, align: 'end', overlap: -.1 }), fit: .68,
  }),
};
for (const item of TEMPLATES) {
  const up = UPGRADES[item.id];
  if (up) item.style = { ...item.style, ...up, keyword: {} };
}

const editorial = new Map(TEMPLATES.filter(t => t.category === 'Editorial').map(t => [t.id, t.animationId]));
