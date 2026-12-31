/** Ready-made caption looks: typography, colour, keyword treatment, position and motion together. */
import type { CaptionStyle } from '../types';
import { BUILT_IN_STYLES } from './styles';

export const TEMPLATE_CATEGORIES = [
  'Creator', 'Editorial', 'Cinematic', 'Handmade', 'Playful', 'Artistic',
] as const;
export type TemplateCategory = typeof TEMPLATE_CATEGORIES[number];
export interface Template { id: string; name: string; category: TemplateCategory; animationId: string; style: CaptionStyle; sample: string; tags?: string }

const plain: CaptionStyle = { ...BUILT_IN_STYLES[0], strokeWidth: 0, shadowBlur: 18, shadowY: 4, shadowColor: '#00000099', y: 80, anchor: 'middle', autoKeyword: true, layout: 'lines', tilt: 0, keyword: {} };
const t = (name: string, category: TemplateCategory, animationId: string, sample: string, style: Partial<CaptionStyle>): Template => {
  const id = `tpl_${name.toLowerCase().replace(/[^a-z]+/g, '_')}`;
  return { id, name, category, animationId, sample, style: { ...plain, ...style, id, name } };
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
  edition('Starfall', 'Music & lyrics', 'tidal', 'under your spell', 'dreamy pop kpop synth celestial orbit stars ethereal', {
    artwork: 'orbit', fontFamily: 'Instrument Serif', fontWeight: 400, fontSize: 86, textCase: 'lowercase', y: 69,
    glow: true, glowColor: '#be87ff99', glowBlur: 19, keyword: { italic: true, color: '#ffdaff', scale: 1.18 },
  }),
];
