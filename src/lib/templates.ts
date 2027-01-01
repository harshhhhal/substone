/** Ready-made caption looks: typography, colour, keyword treatment, position and motion together. */
import type { CaptionStyle } from '../types';
import { BUILT_IN_STYLES } from './styles';
import { BUILT_IN_ANIMATIONS } from './animation';

export const TEMPLATE_CATEGORIES = [
  'Creator', 'Editorial', 'Cinematic', 'Handmade', 'Playful', 'Artistic',
] as const;
export type TemplateCategory = typeof TEMPLATE_CATEGORIES[number];
export interface Template { id: string; name: string; category: TemplateCategory; animationId: string; style: CaptionStyle; sample: string; tags?: string }

// Rank visible changes, including styles that change without a motion preset.
const motions = new Map(BUILT_IN_ANIMATIONS.map(a => [a.id, a]));
export function motionScore(t: Template): number {
  const a = motions.get(t.animationId);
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
  layout: 'phrase', autoKeyword: true, anchor: 'middle', y: 67.4, width: 90,
  fontFamily: 'Poppins', fontWeight: 600, fontSize: 58, letterSpacing: -1.8, lineHeight: 1.12,
  strokeWidth: 0, shadowColor: '#180e0b99', shadowBlur: 5, shadowY: 3,
  keyword: { endingWords: 0, weight: 800, scale: 1.26, textCase: 'uppercase',
    color: '#ed4816', strokeColor: '#fff9ed', strokeWidth: 3 },
};

export const TEMPLATES: Template[] = [
  subtitle('Talking Head', 'Creator', 'It took practice.', 'shorts reels face camera bold yellow keyword', {
    fontFamily: 'Montserrat', fontWeight: 800, fontSize: 66, letterSpacing: -1, strokeWidth: 4, y: 74,
    autoKeyword: true, keyword: { color: '#ffe155' },
  }),
  subtitle('Podcast Clip', 'Creator', 'I hear that a lot.', 'interview follow spoken word mint dark', {
    fontFamily: 'DM Sans', fontWeight: 700, fontSize: 62, y: 79, padding: 17, strokeWidth: 0,
    background: true, backgroundColor: '#12191d', backgroundOpacity: .91, backgroundRadius: 20, shadow: false,
    highlightActive: true, activeColor: '#74f5c4',
  }),
  subtitle('Screen Tutorial', 'Creator', 'Tap to open it.', 'tutorial demo upper top clear controls how to', {
    ...paper('#ffedaa', '#211c13', 9), strokeWidth: 0, fontWeight: 700, fontSize: 53, padding: 15,
    anchor: 'top', y: 10, activeColor: '#903806',
  }),
  subtitle('Day in My Life', 'Creator', 'We got up early.', 'daily vlog soft pastel pink lifestyle', {
    fontFamily: 'Poppins', fontSize: 60, y: 81, color: '#ffe0ed', strokeWidth: 3.5,
    strokeColor: '#341b2c', shadowColor: '#341b2c', shadowBlur: 2, shadowY: 4,
  }),
  subtitle('Follow Along', 'Creator', 'Breathe out slowly.', 'fitness coach lesson workout spoken word cyan', {
    fontFamily: 'Poppins', fontWeight: 800, fontSize: 64, y: 70, strokeWidth: 4,
    highlightActive: true, activeColor: '#74e9ff',
  }),
  subtitle('Quick Tip', 'Creator', 'Save a copy first.', 'explainer how to tutorial white violet keyword', {
    ...paper('#fcfaff', '#211a32', 14), fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 59,
    y: 81, padding: 16, strokeWidth: 0, autoKeyword: true, keyword: { color: '#6132bb' },
  }),

  subtitle('Field Interview', 'Editorial', 'I grew up here.', 'documentary left interview lower third', {
    fontFamily: 'IBM Plex Sans', fontWeight: 500, fontSize: 56, align: 'left', y: 87,
    background: true, backgroundColor: '#0b1925', backgroundOpacity: .85, backgroundRadius: 2,
    strokeWidth: 0, padding: 16, shadow: false,
  }),
  subtitle('Print Edition', 'Editorial', 'It began in June.', 'cream print book essay narration serif italic', {
    ...paper('#fff2db', '#281f1c', 0), fontFamily: 'Instrument Serif', fontWeight: 400, fontSize: 65,
    padding: 15, strokeWidth: 0, autoKeyword: true, keyword: { italic: true, color: '#963519' },
  }),
  subtitle('Video Essay', 'Editorial', 'The city changed.', 'mixed type essay commentary serif italic', {
    fontFamily: 'DM Sans', fontWeight: 500, fontSize: 55, y: 86, strokeWidth: 1.5, shadowBlur: 8,
    autoKeyword: true, keyword: { font: 'Instrument Serif', weight: 400, italic: true, scale: 1.18, color: '#ffddb2' },
  }),
  subtitle('News Desk', 'Editorial', 'The vote is over.', 'news report broadcast upper blue white clear lower third', {
    fontFamily: 'IBM Plex Sans', align: 'left', fontSize: 52, anchor: 'top', y: 9,
    ...paper('#153e8b', '#ffffff', 0), strokeWidth: 0, padding: 15,
  }),
  subtitle('Reading Guide', 'Editorial', 'Read it out loud.', 'language education lesson spoken word light', {
    ...paper('#f6faf5', '#1a252d', 5), fontWeight: 500, fontSize: 55, padding: 16,
    strokeWidth: 0, highlightActive: true, activeColor: '#a12737',
  }),
  subtitle('Pull Quote', 'Editorial', 'We had no map.', 'documentary portrait left highlight block quote', {
    fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 57, align: 'left', y: 83, lineHeight: 1.34,
    strokeWidth: 0, background: true, backgroundColor: '#16171b', backgroundOpacity: .88, backgroundRadius: 3,
    shadow: false, padding: 18, autoKeyword: true, keyword: { plate: '#ffdb86', color: '#231a12' },
  }),

  subtitle('Film Dialogue', 'Cinematic', 'Are you coming?', 'classic movie white outline film translation', {
    fontWeight: 500, fontSize: 52, y: 92, strokeWidth: 2.2, shadowBlur: 3, shadowY: 2,
  }),
  subtitle('Festival Yellow', 'Cinematic', 'Wait for me.', 'foreign film translation yellow vintage cinema', {
    fontFamily: 'IBM Plex Sans', fontSize: 56, color: '#ffe269', y: 91, strokeWidth: 2.5,
    shadowBlur: 1, shadowY: 3, shadowColor: '#000000',
  }),
  subtitle('Period Drama', 'Cinematic', 'You have my word.', 'classic film warm ivory serif period', {
    fontFamily: 'Instrument Serif', fontWeight: 400, fontSize: 65, letterSpacing: .7,
    color: '#fff1d3', strokeWidth: 1.6, shadowBlur: 5, shadowY: 2, y: 89,
  }),
  subtitle('Closed Captions', 'Cinematic', '[door closes]', 'sdh cc accessible high contrast black box sound', {
    ...paper('#000000', '#ffffff', 0), fontSize: 55, fontWeight: 600, lineHeight: 1.3, padding: 14,
    strokeWidth: 0, y: 92,
  }),
  subtitle('Above Credits', 'Cinematic', 'Look behind you.', 'upper top translation signs credits titles', {
    fontFamily: 'DM Sans', fontWeight: 500, fontSize: 54, anchor: 'top', y: 8,
    background: true, backgroundOpacity: .68, backgroundRadius: 6, strokeWidth: 1, shadowBlur: 2,
  }),
  subtitle('Midnight Blue', 'Cinematic', 'Is anyone there?', 'cool thriller night widescreen letterbox', {
    fontFamily: 'Montserrat', fontWeight: 600, fontSize: 50, letterSpacing: .6, color: '#d4efff',
    strokeColor: '#061023', strokeWidth: 2, shadowColor: '#020614', shadowBlur: 6, y: 84,
  }),

  spoken('Tangerine', 'Creator', 'rise_and_pop', 'Save time for detours', 'travel orange white outline reveal', travelCaption),
  spoken('Tangerine Sky', 'Creator', 'spoken_rise', 'Next stop Kyoto', 'travel upper itinerary destination', {
    ...travelCaption, anchor: 'top', y: 23, fontSize: 53, letterSpacing: -.5,
    keyword: { ...travelCaption.keyword, font: 'Bebas Neue', weight: 400, scale: 1.64, strokeWidth: 1.5 },
  }),
  spoken('Tangerine Plus', 'Creator', 'rise_and_pop', 'Make it a trip', 'travel sunset contrast glass panel', {
    ...travelCaption, y: 71, padding: 23, lineHeight: 1.21, background: true, backgroundColor: '#151322',
    backgroundOpacity: .81, backgroundRadius: 24, backgroundBlur: 8, shadow: false,
    keyword: { ...travelCaption.keyword, scale: 1.28, color: '#ff8749', strokeWidth: 0 },
  }),

  spoken('Main Take', 'Creator', 'spoken_rise', 'I chose my path', 'bold white stacked talk shorts', {
    layout: 'phrase', anchor: 'middle', y: 60, fontFamily: 'Inter', fontSize: 64, letterSpacing: -2.6,
    lineHeight: 1.04, autoKeyword: true, keyword: { endingWords: 2, scale: 1.75, color: '#ffffff' },
  }),
  spoken('Straight Talk', 'Creator', 'clean', 'so I tried again', 'centred white dialogue reels interview uppercase hook', {
    anchor: 'middle', y: 58, width: 80, maxLines: 2, fontFamily: 'DM Sans', fontWeight: 700,
    fontSize: 68, letterSpacing: -3.2, strokeWidth: 0, shadowBlur: 6, shadowY: 2,
    keyword: { textCase: 'uppercase', scale: 1.52, color: '#ffffff' },
  }),
  spoken('In My Words', 'Creator', 'spoken_fade', 'I finally did it', 'white italic personal reflection storytime', {
    layout: 'bracket', anchor: 'middle', y: 48, fontFamily: 'Inter', fontSize: 50, italic: true,
    letterSpacing: -1.6, lineHeight: 1.04, autoKeyword: true, keyword: { scale: 2.28, italic: false, color: '#ffffff' },
  }),
  spoken('Lemon Cut', 'Creator', 'clean', 'three sides to everything', 'yellow solo hook jump cut opener', {
    layout: 'solo', anchor: 'middle', y: 49, fontFamily: 'DM Sans', fontWeight: 500, fontSize: 120,
    letterSpacing: -5, color: '#ffff95', strokeWidth: 0, shadowBlur: 10,
  }),
  spoken('Flash Frame', 'Creator', 'impact_slam', 'plot twist', 'urgent red short hook punch', {
    ...paper('#cf142e', '#fffdfa', 3), fontFamily: 'Anton', fontWeight: 400, fontSize: 89,
    textCase: 'uppercase', strokeWidth: 0, padding: 13, y: 70, lineHeight: 1.12,
  }),
  spoken('Name Slate', 'Editorial', 'spoken_rise', 'meet the director', 'intro black ivory title card identity', {
    ...paper('#fffde8', '#17161b', 5), fontFamily: 'Inter', layout: 'bracket', fontSize: 50,
    strokeWidth: 0, padding: 24, letterSpacing: -2, lineHeight: 1.06, anchor: 'middle', y: 53,
    autoKeyword: true, keyword: { scale: 1.95, endingWords: 1, color: '#17161b' },
  }),
  spoken('Red Letter', 'Editorial', 'typewriter', 'I saved your message.', 'message upper red quote typing', {
    ...paper('#cb143a', '#fffafa', 4), fontFamily: 'DM Sans', fontWeight: 500, fontSize: 47,
    anchor: 'top', y: 12, width: 78, align: 'left', lineHeight: 1.24, padding: 20, strokeWidth: 0,
  }),
  spoken('Big Picture', 'Editorial', 'spoken_rise', 'the bigger question', 'condensed upper headline explainer', {
    anchor: 'top', y: 9, fontFamily: 'Montserrat', layout: 'phrase', lineHeight: 1.06, fontSize: 48,
    autoKeyword: true, keyword: { font: 'Bebas Neue', weight: 400, scale: 2.6, textCase: 'uppercase', color: '#ffefda' },
  }),
  spoken('Lemon Lines', 'Cinematic', 'clean', 'the face you show', 'butter yellow minimalist dialogue film', {
    fontFamily: 'DM Sans', fontWeight: 500, fontSize: 60, color: '#ffff99', letterSpacing: -2.5,
    y: 81, shadowBlur: 5, strokeWidth: 0, maxLines: 2,
  }),
  spoken('Off Centre', 'Cinematic', 'spoken_fade', 'we belong here', 'yellow staggered phrase portrait film', {
    anchor: 'middle', y: 51, layout: 'bracket', fontFamily: 'DM Sans', fontWeight: 500, fontSize: 58,
    letterSpacing: -2.5, lineHeight: 1.04, color: '#ffff98', strokeWidth: 0,
    autoKeyword: true, keyword: { scale: 1.85, color: '#ffff98' },
  }),

  spoken('Headroom', 'Creator', 'spoken_fade', 'a little closer to home', 'vlog warm upper talking head voiceover', {
    anchor: 'top', y: 14, fontFamily: 'Inter', fontWeight: 600, fontSize: 53,
    color: '#fff2ce', letterSpacing: -.9, shadowColor: '#382018', strokeColor: '#352016',
  }),
  spoken('Quick Cuts', 'Creator', 'clean', 'make every second count', 'top single word jump cut reaction minimalist', {
    layout: 'solo', anchor: 'top', y: 16, fontSize: 71, letterSpacing: -2, strokeWidth: 2,
  }),
  spoken('Cherry Drop', 'Creator', 'spoken_rise', 'time for a reset', 'berry pink bold hook stacked upper left', {
    layout: 'steps', align: 'left', anchor: 'top', y: 10, fontFamily: 'Inter', fontSize: 58, letterSpacing: -1,
    autoKeyword: true, keyword: { font: 'Anton', weight: 400, scale: 1.95, color: '#ff526f', textCase: 'uppercase' },
  }),
  spoken('Morning Mirror', 'Creator', 'smooth_fade', 'GRWM for uni', 'routine pink fashion beauty two lines', {
    anchor: 'top', y: 12, layout: 'stack', fontFamily: 'Poppins', fontSize: 52, fontWeight: 600,
    autoKeyword: true, keyword: { font: 'Archivo Black', weight: 400, scale: 1.55, color: '#ffcbe3', textCase: 'uppercase' },
  }),
  spoken('Mint Pass', 'Creator', 'mint_tracker', 'here is the trick', 'tracking green active word highlighter tutorial', {
    fontFamily: 'Inter', fontWeight: 700, fontSize: 60, strokeWidth: 0, lineHeight: 1.32,
    highlightActive: true, activeColor: '#082a26', y: 76, shadowBlur: 5, shadowColor: '#11131a80',
  }),
  spoken('Split Sprint', 'Creator', 'spoken_rise', 'one step at a time', 'sport shorts pairs orange condensed', {
    layout: 'pairs', fontFamily: 'Bebas Neue', fontWeight: 400, fontSize: 83, lineHeight: 1.02,
    letterSpacing: 1, y: 76, autoKeyword: true, keyword: { color: '#ffac56', scale: 1.16 },
  }),

  spoken('Cover Line', 'Editorial', 'spoken_fade', 'the city remembers us', 'serif headline stacked red feature', {
    layout: 'steps', fontFamily: 'Instrument Serif', italic: true, fontWeight: 400, fontSize: 64,
    autoKeyword: true, keyword: { font: 'Anton', weight: 400, italic: false, scale: 1.45, color: '#ff745b', textCase: 'uppercase' },
  }),
  spoken('Side Column', 'Editorial', 'spoken_rise', 'we took a detour', 'upper left interview pairs story', {
    layout: 'pairs', align: 'left', anchor: 'top', y: 11, fontFamily: 'Space Grotesk', fontWeight: 500, fontSize: 54,
    autoKeyword: true, keyword: { scale: 1.43, weight: 700, color: '#ffe29c' },
  }),
  spoken('Proof Sheet', 'Editorial', 'clean', 'read between the lines', 'white paper active word black transcript', {
    ...paper('#fffdfa', '#181722', 10), strokeWidth: 0, padding: 17, fontFamily: 'Inter', fontWeight: 600,
    highlightActive: true, inactiveColor: '#706d76', activeColor: '#171423', y: 86,
  }),
  spoken('The Byline', 'Editorial', 'smooth_fade', 'details change everything', 'two fonts fashion cream magazine headline', {
    layout: 'stack', fontFamily: 'IBM Plex Sans', fontWeight: 500, fontSize: 48, letterSpacing: 2, textCase: 'uppercase',
    autoKeyword: true, keyword: { font: 'Instrument Serif', weight: 400, italic: true, textCase: 'lowercase', scale: 2, color: '#ffe5bc' },
  }),

  spoken('Soft Focus', 'Cinematic', 'smooth_fade', 'we lost track of time', 'italic lowercase montage travel diary', {
    italic: true, fontFamily: 'Inter', fontWeight: 400, textCase: 'lowercase', letterSpacing: -1.4,
    fontSize: 60, y: 44, anchor: 'middle', shadowBlur: 11, strokeWidth: 1,
  }),
  spoken('Wide Release', 'Cinematic', 'smooth_fade', 'after the last train', 'wide tracking uppercase two words cinema', {
    layout: 'pairs', fontFamily: 'Montserrat', fontWeight: 600, fontSize: 49, letterSpacing: 7,
    lineHeight: 1.38, textCase: 'uppercase', y: 80,
  }),
  spoken('Last Light', 'Cinematic', 'spoken_fade', 'stay a little longer', 'gold one word slow serif', {
    layout: 'solo', fontFamily: 'Instrument Serif', fontWeight: 400, fontSize: 96,
    color: '#ffdb87', anchor: 'middle', y: 68, letterSpacing: 1.5,
  }),
  spoken('Velour', 'Cinematic', 'blur_reveal', 'until we meet again', 'pink rose italic soft romance', {
    layout: 'pairs', fontFamily: 'Instrument Serif', fontWeight: 400, italic: true, fontSize: 78,
    color: '#ffc8db', strokeColor: '#350d26', shadowColor: '#3b102c', y: 78,
  }),

  spoken('Postscript', 'Handmade', 'underscore', 'that was the plan', 'pen underline handwritten mixed text', {
    fontSize: 58, lineHeight: 1.35, autoKeyword: true,
    keyword: { font: 'Caveat', scale: 1.55, color: '#ffb6d0' },
  }),
  spoken('Sun Sketch', 'Handmade', 'spoken_fade', 'find your sunshine', 'journal warm pen yellow glow chalk', {
    layout: 'stack', fontFamily: 'Caveat', fontSize: 74, color: '#fff5cd',
    autoKeyword: true, keyword: { font: 'Permanent Marker', weight: 400, color: '#ffcf56', scale: 1.12 },
  }),
  spoken('Laser Tape', 'Playful', 'word_pop', 'read the tiny print', 'green neon word pairs sticker', {
    layout: 'pairs', fontFamily: 'Archivo Black', fontWeight: 400, textCase: 'uppercase', lineHeight: 1.32,
    autoKeyword: true, keyword: { plate: '#bbff64', color: '#101419' }, strokeWidth: 0,
  }),
  spoken('Bass Cut', 'Playful', 'impact_slam', 'wait for the beat', 'single word punch music impact', {
    layout: 'solo', fontFamily: 'Anton', fontWeight: 400, fontSize: 118, textCase: 'uppercase',
    anchor: 'middle', y: 63, color: '#8ff5ff', strokeWidth: 4, strokeColor: '#191436', shadowColor: '#8143e6', shadowBlur: 0, shadowX: 6, shadowY: 7,
  }),

  spoken('Room to Breathe', 'Creator', 'spoken_fade', 'it feels like home', 'spaced words minimalist upper storytime', {
    layout: 'spread', anchor: 'top', y: 19, fontFamily: 'Inter', fontWeight: 500, fontSize: 52,
    color: '#fff5d9', lineHeight: 1.38, width: 78, letterSpacing: -.8,
  }),
  spoken('Night Dispatch', 'Editorial', 'typewriter', 'the city wakes up', 'typewriter print documentary reveal', {
    layout: 'pairs', fontFamily: 'Instrument Serif', fontWeight: 400, fontSize: 71,
    align: 'left', y: 85, autoKeyword: true, keyword: { italic: true, color: '#efbe87', scale: 1.21 },
  }),
  spoken('Sodium Lights', 'Cinematic', 'smooth_fade', 'after hours', 'gold amber glow soft title night', {
    color: '#fff6cf', glow: true, glowColor: '#ff9a3488', glowBlur: 15, fontFamily: 'Space Grotesk',
    textCase: 'uppercase', fontSize: 61, letterSpacing: 1.6, y: 69, strokeWidth: 0,
  }),

  t('Headliner', 'Creator', 'impact_slam', 'this changes everything', { fontFamily: 'Anton', fontWeight: 400, fontSize: 112, textCase: 'uppercase', strokeWidth: 6, keyword: { color: '#ffd84d', scale: 1.28 } }),
  t('Studio Pill', 'Creator', 'glide_pill', 'follow every single word', { fontFamily: 'DM Sans', fontWeight: 700, fontSize: 76, keyword: {}, autoKeyword: false, activeColor: '#ffffff' }),
  t('Tower', 'Creator', 'card_toss', 'build your own empire', { fontFamily: 'Archivo Black', fontWeight: 400, fontSize: 68, textCase: 'uppercase', layout: 'stack', lineHeight: 1.05, keyword: { color: '#c8ff4d', scale: 1.9 }, y: 66 }),
  t('Block Party', 'Creator', 'block_beat', 'stop scrolling right now', { fontFamily: 'Montserrat', fontWeight: 800, fontSize: 78, textCase: 'uppercase', strokeWidth: 5, keyword: { scale: 1.12 } }),
  t('Magazine', 'Editorial', 'editorial_rise', 'the quiet art of focus', { fontFamily: 'Instrument Serif', fontWeight: 400, fontSize: 104, lineHeight: 1.05, shadowBlur: 24, keyword: { italic: true, color: '#f4c7a1', scale: 1.15 } }),
  t('Two Voice', 'Editorial', 'swell', 'design is how it works', { fontFamily: 'Inter', fontWeight: 500, fontSize: 62, textCase: 'lowercase', letterSpacing: -1, keyword: { font: 'Instrument Serif', italic: true, weight: 400, scale: 1.75, color: '#ffffff' }, layout: 'stack', lineHeight: 1, y: 72 }),
  t('Plate', 'Editorial', 'sweep_bar', 'three things nobody tells you', { fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 66, background: true, backgroundColor: '#f2efe8', backgroundOpacity: 1, color: '#141414', inactiveColor: '#141414', shadow: false, backgroundRadius: 6, padding: 20, keyword: { color: '#d63a1f' } }),
  t('Marker Notes', 'Handmade', 'marker_swipe', 'here is the real secret', { fontFamily: 'Poppins', fontWeight: 800, fontSize: 80, lineHeight: 1.35, tilt: 1.5, keyword: { scale: 1.12 } }),
  t('Annotate', 'Handmade', 'circle_it', 'pay attention to this', { fontFamily: 'DM Sans', fontWeight: 700, fontSize: 78, lineHeight: 1.45, keyword: { font: 'Permanent Marker', weight: 400, scale: 1.12 } }),
  t('Journal', 'Handmade', 'handwritten', 'little moments matter most', { fontFamily: 'Caveat', fontWeight: 700, fontSize: 112, lineHeight: 1.05, keyword: { color: '#ffd9a0', scale: 1.2 } }),
  t('Underlined', 'Handmade', 'underscore', 'one habit worth keeping', { fontFamily: 'Archivo Black', fontWeight: 400, fontSize: 72, keyword: { color: '#ffd84d' } }),
  t('Title Card', 'Cinematic', 'air_kerning', 'somewhere far from here', { fontFamily: 'Instrument Serif', fontWeight: 400, fontSize: 88, textCase: 'uppercase', letterSpacing: 8, keyword: { color: '#e9d8b4' }, y: 84 }),
  t('Dream Haze', 'Cinematic', 'liquid_focus', 'everything felt different', { fontFamily: 'Instrument Serif', fontWeight: 400, fontSize: 100, glow: true, glowColor: '#ffffff66', glowBlur: 22, keyword: { italic: true } }),
  t('Afterimage', 'Cinematic', 'echo_trail', 'never look back again', { fontFamily: 'Anton', fontWeight: 400, fontSize: 118, textCase: 'uppercase', keyword: { color: '#ff6a3d', scale: 1.2 } }),
  t('Signal', 'Cinematic', 'chroma_snap', 'the future is loud', { fontFamily: 'Unbounded', fontWeight: 800, fontSize: 64, textCase: 'uppercase', keyword: { scale: 1.3 } }),
  t('Bubblegum', 'Playful', 'jelly_drop', 'oh wow that is wild', { fontFamily: 'Poppins', fontWeight: 800, fontSize: 92, strokeWidth: 9, strokeColor: '#3b1d5e', tilt: 4, shadowColor: '#3b1d5e', shadowBlur: 0, shadowY: 9, keyword: { color: '#ff8fd0', scale: 1.2 } }),
  t('Arcade', 'Playful', 'cipher', 'level up your videos', { fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 78, textCase: 'uppercase', glow: true, glowColor: '#2bffb399', glowBlur: 20, keyword: { color: '#2bffb3' } }),
  t('Pop Up 3D', 'Playful', 'depth_build', 'make it stand out', { fontFamily: 'Archivo Black', fontWeight: 400, fontSize: 92, textCase: 'uppercase', strokeWidth: 3, strokeColor: '#141414', keyword: { color: '#ffd84d', scale: 1.2 } }),
  t('Neon Flood', 'Playful', 'outline_flood', 'turn the volume up', { fontFamily: 'Archivo Black', fontWeight: 400, fontSize: 76, textCase: 'uppercase', autoKeyword: false }),

  edition('Cut & Paste', 'Paper & collage', 'card_toss', 'break the rules', 'zine punk streetwear magazine ransom cutout', {
    artwork: 'ransom', color: '#1c1327', inactiveColor: '#1c1327', fontFamily: 'Archivo Black', fontWeight: 400, fontSize: 73, textCase: 'uppercase',
    lineHeight: 1.42, tilt: 3, shadow: false, keyword: { font: 'Permanent Marker', color: '#171426', scale: 1.1 },
  }),
  edition('Study Break', 'Paper & collage', 'handwritten', 'one more chapter', 'study vlog notes journal school booktok', {
    artwork: 'notebook', ...paper('#fff9e4', '#243c70'), fontFamily: 'Caveat', fontWeight: 700, fontSize: 94,
    padding: 40, lineHeight: 1.14, keyword: { color: '#a8294d' },
  }),
  edition('Love Letter', 'Paper & collage', 'smooth_fade', 'still thinking of you', 'romance wedding diary coquette soft heart', {
    artwork: 'valentine', ...paper('#ffe0e6', '#78223f', 28), fontFamily: 'Instrument Serif', fontWeight: 400,
    fontSize: 88, keyword: { italic: true, color: '#be1746', scale: 1.12 },
  }),
  edition('Rubber Stamp', 'Paper & collage', 'impact_slam', 'final warning', 'grunge print protest industrial bold', {
    artwork: 'stamp', fontFamily: 'Bebas Neue', fontWeight: 400, fontSize: 100, textCase: 'uppercase',
    letterSpacing: 3, lineHeight: 1.05, color: '#ffe5bd', keyword: { color: '#ff7359' }, y: 71,
  }),

  edition('Root Access', 'Retro tech', 'terminal', 'system online', 'hacker code computer dev tutorial green crt', {
    artwork: 'terminal', ...paper('#041b12', '#85ffb5', 10), fontFamily: 'IBM Plex Sans', fontWeight: 600,
    fontSize: 66, letterSpacing: 3, textCase: 'uppercase', align: 'left', keyword: { color: '#defdb2' }, glow: true, glowColor: '#55ff9955',
  }),
  edition('Popup Window', 'Retro tech', 'iris_open', 'are you sure?', 'y2k old web glitch browser pixel meme', {
    artwork: 'desktop', ...paper('#eeeaff', '#231646', 0), fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 70,
    keyword: { color: '#5531c7' }, padding: 32,
  }),
  edition('Blue Bubble', 'Retro tech', 'typewriter', 'wait for me', 'messages text bubble dm storytime chat blue', {
    artwork: 'chat', ...paper('#1355dd', '#ffffff', 60), fontFamily: 'DM Sans', fontWeight: 500, fontSize: 71,
    align: 'left', x: 48, width: 76, autoKeyword: false, padding: 35,
  }),
  edition('Camcorder', 'Retro tech', 'chroma_snap', 'summer replay', 'vhs rewind film analog rec camera vlog', {
    artwork: 'tape', fontFamily: 'IBM Plex Sans', fontWeight: 600, fontSize: 66, letterSpacing: 3,
    textCase: 'uppercase', strokeWidth: 2, keyword: { color: '#fef28a' }, y: 84,
  }),

  edition('Boarding Pass', 'Travel', 'shutter_blinds', 'next stop tokyo', 'airport plane ticket trip city itinerary', {
    artwork: 'ticket', ...paper('#f3ede3', '#222338', 10), fontFamily: 'Bebas Neue', fontWeight: 400,
    fontSize: 88, letterSpacing: 3, textCase: 'uppercase', keyword: { color: '#be3717' },
  }),
  edition('Air Mail', 'Travel', 'editorial_rise', 'wish you were here', 'postcard holiday letter vacation abroad', {
    artwork: 'postcard', ...paper('#fff5df', '#24345d', 0), fontFamily: 'Caveat', fontWeight: 700, fontSize: 90,
    padding: 40, keyword: { font: 'Instrument Serif', weight: 400, italic: true, color: '#aa382e' },
  }),
  edition('Scenic Route', 'Travel', 'slide_up', 'take the detour', 'road trip highway sign directions outdoors', {
    artwork: 'sign', ...paper('#075849', '#ffffff', 19), fontFamily: 'Inter', fontWeight: 700, fontSize: 72,
    align: 'left', padding: 36, keyword: { color: '#ffec87' },
  }),
  edition('True North', 'Travel', 'air_kerning', 'beyond the ridge', 'hiking luxury documentary nature minimal adventure', {
    artwork: 'compass', fontFamily: 'Instrument Serif', fontWeight: 400, fontSize: 88, textCase: 'uppercase',
    letterSpacing: 5, keyword: { color: '#ffe2a0' }, y: 72, lineHeight: 1.08,
  }),

  edition('Photo Finish', 'Sports & gaming', 'seam_join', 'full throttle', 'motorsport racing cars f1 speed', {
    artwork: 'finish', ...paper('#ff522c', '#160e0c', 0), fontFamily: 'Anton', fontWeight: 400, fontSize: 94,
    textCase: 'uppercase', keyword: { color: '#fffbea' }, lineHeight: 1.12, y: 76,
  }),
  edition('Varsity', 'Sports & gaming', 'punch_in', 'home team', 'basketball college jersey baseball gym workout', {
    artwork: 'varsity', fontFamily: 'Archivo Black', fontWeight: 400, fontSize: 81, color: '#ffe29b', textCase: 'uppercase',
    strokeWidth: 7, strokeColor: '#15234e', shadowColor: '#fa7154', shadowY: 11, shadowBlur: 0, keyword: { color: '#fffdf7' },
  }),
  edition('Combo Meter', 'Sports & gaming', 'jelly_drop', 'perfect combo', 'esports gaming arcade stream hud health bar', {
    artwork: 'combo', fontFamily: 'Unbounded', fontWeight: 800, fontSize: 68, textCase: 'uppercase',
    strokeWidth: 4, strokeColor: '#101125', keyword: { color: '#a6ff3d' }, y: 76,
  }),
  edition('Match Point', 'Sports & gaming', 'stagger', 'what a save', 'football score replay highlight soccer tennis broadcast', {
    artwork: 'score', ...paper('#201650', '#ffffff', 0), fontFamily: 'Space Grotesk', fontWeight: 700,
    fontSize: 66, align: 'left', textCase: 'uppercase', letterSpacing: 1, keyword: { color: '#34ffcd' }, y: 87,
  }),

  edition('Soundcheck', 'Music & lyrics', 'sing_along', 'feel the bass', 'karaoke audio podcast rhythm club spectrum', {
    artwork: 'equalizer', fontFamily: 'Anton', fontWeight: 400, fontSize: 88, textCase: 'uppercase',
    strokeWidth: 3, strokeColor: '#140d33', letterSpacing: 2, y: 75, autoKeyword: false,
  }),
  edition('Needle Drop', 'Music & lyrics', 'smooth_fade', 'on repeat', 'vinyl jazz lofi playlist record soul', {
    artwork: 'vinyl', ...paper('#271713', '#ffe6c6', 100), fontFamily: 'Instrument Serif', fontWeight: 400,
    fontSize: 84, keyword: { color: '#ffac7a', italic: true }, padding: 32,
  }),
  edition('Backstage', 'Music & lyrics', 'block_beat', 'one more song', 'festival concert wristband tour band pass', {
    artwork: 'wristband', ...paper('#181324', '#ffffff', 0), fontFamily: 'Bebas Neue', fontWeight: 400,
    fontSize: 86, textCase: 'uppercase', letterSpacing: 4, autoKeyword: false, lineHeight: 1.27,
  }),
  edition('Cherry Ribbon', 'Paper & collage', 'spoken_rise', 'cherry season', 'food review red brush upper banner', {
    artwork: 'ribbon', fontFamily: 'Inter', fontWeight: 700, fontSize: 70, layout: 'subtitle',
    anchor: 'top', y: 13, align: 'left', letterSpacing: -2, shadow: false, autoKeyword: false,
  }),
  edition('Wishing Hour', 'Travel', 'smooth_fade', 'a little magic', 'stars vlog sparkle italic travel diary', {
    artwork: 'twinkle', fontFamily: 'DM Sans', fontWeight: 500, italic: true, fontSize: 62,
    layout: 'subtitle', anchor: 'middle', y: 39, color: '#fffcf3', autoKeyword: false, shadowColor: '#181429',
  }),
  edition('Talk Back', 'Paper & collage', 'smooth_fade', 'What if we tried?', 'speech bubble comic dialogue', {
    ...paper('#fffee9', '#21152b', 44), artwork: 'speech', fontFamily: 'DM Sans', fontWeight: 700,
    anchor: 'top', y: 18, width: 74, padding: 32, fontSize: 55, layout: 'subtitle', autoKeyword: false,
  }),
  edition('Point Card', 'Editorial', 'spoken_fade', '1 Make a plan', 'number list explainer step chapter burgundy', {
    artwork: 'point', layout: 'subtitle', anchor: 'middle', y: 45, align: 'left', width: 81, fontSize: 48,
    fontFamily: 'Inter', fontWeight: 500, background: true, backgroundColor: '#510f26', backgroundOpacity: .82,
    backgroundRadius: 16, padding: 24, autoKeyword: false, shadow: false,
  }),
  edition('Look It Up', 'Retro tech', 'spoken_fade', 'where to start', 'search bar query tutorial browser', {
    artwork: 'finder', ...paper('#fffdf6', '#211f30', 60), fontFamily: 'Inter', fontWeight: 500,
    fontSize: 47, autoKeyword: false, padding: 19, layout: 'subtitle',
  }),
  edition('Paste Up', 'Paper & collage', 'spoken_rise', 'make it yours', 'rough torn paper orange ink print', {
    artwork: 'torn', fontFamily: 'Bebas Neue', fontWeight: 400, fontSize: 79, letterSpacing: 1.2,
    color: '#2a1624', shadow: false, keyword: { color: '#b53416' }, layout: 'subtitle',
  }),
  edition('Starfall', 'Music & lyrics', 'tidal', 'under your spell', 'dreamy pop kpop synth celestial orbit stars ethereal', {
    artwork: 'orbit', fontFamily: 'Instrument Serif', fontWeight: 400, fontSize: 86, textCase: 'lowercase', y: 69,
    glow: true, glowColor: '#be87ff99', glowBlur: 19, keyword: { italic: true, color: '#ffdaff', scale: 1.18 },
  }),
];
