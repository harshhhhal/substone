/** Ready-made caption looks: typography, colour, keyword treatment, position and motion together. */
import type { CaptionStyle } from '../types';
import { BUILT_IN_STYLES } from './styles';

export type TemplateCategory = 'Creator' | 'Editorial' | 'Handmade' | 'Cinematic' | 'Playful';
export const TEMPLATE_CATEGORIES: TemplateCategory[] = ['Creator', 'Editorial', 'Handmade', 'Cinematic', 'Playful'];
export interface Template { id: string; name: string; category: TemplateCategory; animationId: string; style: CaptionStyle; sample: string }

const plain: CaptionStyle = { ...BUILT_IN_STYLES[0], strokeWidth: 0, shadowBlur: 18, shadowY: 4, shadowColor: '#00000099', y: 80, anchor: 'middle', autoKeyword: true, layout: 'lines', tilt: 0, keyword: {} };
const t = (name: string, category: TemplateCategory, animationId: string, sample: string, style: Partial<CaptionStyle>): Template => {
  const id = `tpl_${name.toLowerCase().replace(/[^a-z]+/g, '_')}`;
  return { id, name, category, animationId, sample, style: { ...plain, ...style, id, name } };
};

export const TEMPLATES: Template[] = [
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
];
