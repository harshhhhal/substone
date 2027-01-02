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
  // Only the original built-in receives the template's choreography. Saved legacy
  // styles and user-selected motions still follow their own settings.
  if (style.motion) {
    if (style.motion.id !== a.id || !a.builtIn || a.entrance === 'None') return a;
    const { id, ...overrides } = style.motion;
    const tuned: AnimationPreset = { ...a, timing: 'spoken', level: a.level === 'character' ? 'character' : 'word',
      easing: 'easeOut', duration: Math.min(a.duration, .24), ...overrides };
    return (Object.keys(tuned) as (keyof AnimationPreset)[]).every(key => tuned[key] === a[key]) ? a : tuned;
  }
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

const plain: CaptionStyle = { ...BUILT_IN_STYLES[0], strokeWidth: 0, shadowBlur: 18, shadowY: 4, shadowColor: '#00000080', y: 65, anchor: 'bottom', width: 88, pageWords: 5, autoKeyword: true, layout: 'lines', tilt: 0, keyword: {} };
const t = (name: string, category: TemplateCategory, animationId: string, sample: string, style: Partial<CaptionStyle>): Template => {
  const id = `tpl_${name.toLowerCase().replace(/[^a-z]+/g, '_')}`;
  return { id, name, category, animationId, sample, style: { ...plain, motion: { id: animationId }, ...(style.layout === 'stack' ? { maxLines: 4 } : {}), ...style, id, name } };
};

// Artwork is optional project data. Original templates keep their existing IDs and rendering.
const edition = (name: string, theme: string, animationId: string, sample: string, tags: string,
  style: Partial<CaptionStyle> & Required<Pick<CaptionStyle, 'artwork'>>) => ({
  ...t(name, 'Artistic', animationId, sample, {
    width: 80, padding: 32, fullWidth: true, lineHeight: 1.22, ...style,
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
    layout: 'subtitle', pageWords: undefined, padding: 12, autoKeyword: false,
    shadowBlur: 20, shadowY: 5,
    inactiveColor: style.color ?? '#ffffff', ...style,
  }),
  tags: 'subtitle dialogue ' + tags,
});

// Motion follows word timestamps. Keep short phrases together and leave room for faces.
const spoken = (name: string, category: TemplateCategory, animationId: string, sample: string, tags: string,
  style: Partial<CaptionStyle>): Template => ({
  ...t(name, category, animationId, sample, {
    fontFamily: 'DM Sans', fontWeight: 700, fontSize: 60, lineHeight: 1.16,
    width: 86, padding: 10, layout: 'subtitle', maxLines: 3,
    autoKeyword: false, ...style,
  }), tags: 'subtitle ' + tags,
});

const travelCaption: Partial<CaptionStyle> = {
  layout: 'phrase', autoKeyword: true, width: 90, fontFamily: 'Poppins', fontWeight: 600,
  fontSize: 64, letterSpacing: -1.6, lineHeight: .95, pageWords: 6, treatment: 'travel',
  keyword: { endingWords: 0, weight: 800, scale: 100 / 64, textCase: 'uppercase', color: '#ed4816',
    strokeColor: '#fff9ed', strokeWidth: 3, letterSpacing: -1.1 },
};

type Tier = Lockup['hero'];
const tier = (font: string, weight: number, size: number, o: Partial<Tier> = {}): Tier =>
  ({ font, weight, size, tracking: 0, align: 'center', ...o });
const lockStyle = (lockup: Lockup, o: Partial<CaptionStyle> = {}): Partial<CaptionStyle> => ({
  layout: 'lockup', lockup, fontFamily: lockup.hero.font, fontWeight: lockup.hero.weight, fontSize: 96,
  lineHeight: 1, letterSpacing: 0, width: 90, padding: 8, y: 65, anchor: 'bottom', autoKeyword: true,
  strokeWidth: 0, shadowColor: '#00000080', shadowBlur: 22, shadowY: 5, ...o,
});
const lock = (name: string, category: TemplateCategory, animationId: string, sample: string, tags: string,
  lockup: Lockup, o: Partial<CaptionStyle> = {}): Template =>
  ({ ...t(name, category, animationId, sample, lockStyle(lockup, o)), tags: 'lockup tiered ' + tags });

const grotesk = (size: number, o: Partial<Tier> = {}) => tier('Inter Tight', 800, size, { tracking: -.045, ...o });
const aside = (size: number, o: Partial<Tier> = {}) => tier('Inter Tight', 700, size, { italic: true, tracking: -.035, ...o });


const gold = 'linear-gradient(180deg,#fff3c4 8%,#f4c55a 48%,#a8701c 78%,#ffe39a)';
const caps = 'uppercase' as const;
const top = { anchor: 'bottom', y: 16 } as const;
const twoRows = { layout: 'lines', rowPattern: 'balanced' } as const;
const card = { fullWidth: true, width: 78, padding: 30 };
const pair = (side: Tier, hero: Tier, fit: number, options: Partial<CaptionStyle> = {}) =>
  lockStyle({ lead: { ...side, align: 'start' }, hero, tail: { ...side, align: 'end' }, fit }, options);

export const TEMPLATES: Template[] = [
  subtitle('Talking Head', 'Creator', 'It took practice.', 'shorts reels face camera bold yellow keyword', {
    fontFamily: 'Inter Tight', fontWeight: 800, fontSize: 72, letterSpacing: -2.52, autoKeyword: true,
    keyword: { color: '#ffe155', font: 'Anton', weight: 400, scale: 1.45, letterSpacing: 0, textCase: caps },
  }),
  subtitle('Podcast Clip', 'Creator', 'I hear that a lot.', 'interview follow spoken word mint dark', {
    fontFamily: 'Nunito', fontWeight: 800, fontSize: 68, padding: 20, background: true, backgroundColor: '#141218',
    backgroundOpacity: .82, backgroundBlur: 14, backgroundRadius: 40, shadow: false, highlightActive: true, activeColor: '#74f5c4',
  }),
  subtitle('Screen Tutorial', 'Creator', 'Tap to open it.', 'tutorial demo upper top clear controls how to', {
    fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 64, ...paper('#ffedaa', '#211c13', 9), ...top, padding: 17, finishColor: '#17161b', finish: 'plinth',
  }),
  subtitle('Day in My Life', 'Creator', 'We got up early.', 'daily vlog soft pastel pink lifestyle', {
    fontFamily: 'Quicksand', fontWeight: 700, fontSize: 66, color: '#ffe0ed', autoKeyword: true,
    keyword: { font: 'Caveat', weight: 700, scale: 1.55, color: '#ff8fc4' },
  }),
  subtitle('Follow Along', 'Creator', 'Breathe out slowly.', 'fitness coach lesson workout spoken word cyan', {
    fontFamily: 'Barlow Condensed', fontWeight: 800, fontSize: 96, textCase: caps, highlightActive: true, activeColor: '#74e9ff',
  }),
  subtitle('Quick Tip', 'Creator', 'Save a copy first.', 'explainer how to tutorial white violet keyword', {
    fontFamily: 'Poppins', fontWeight: 700, fontSize: 64, ...paper('#ffffff', '#211a32', 52), padding: 22,
    autoKeyword: true, keyword: { color: '#6132bb', plate: '#efe8ff' },
  }),

  subtitle('Field Interview', 'Editorial', 'I grew up here.', 'documentary left interview lower third', {
    fontFamily: 'Open Sans', fontWeight: 600, fontSize: 62, ...paper('#0b1925', '#ffffff', 2), align: 'left',
    backgroundOpacity: .85, padding: 21, finish: 'margin', finishColor: '#e7c777',
  }),
  subtitle('Print Edition', 'Editorial', 'It began in June.', 'cream print book essay narration serif italic', {
    fontFamily: 'Lora', fontWeight: 600, fontSize: 66, ...paper('#fff2db', '#281f1c', 0), padding: 22, autoKeyword: true,
    keyword: { italic: true, color: '#963519', font: 'Playfair Display', weight: 700, scale: 1.35 },
    finish: 'rules', finishColor: '#963519',
  }),
  subtitle('Video Essay', 'Editorial', 'The city changed.', 'mixed type essay commentary serif italic', {
    fontFamily: 'Raleway', fontWeight: 600, fontSize: 62, autoKeyword: true, letterSpacing: 1,
    keyword: { font: 'Cormorant Garamond', weight: 700, italic: true, scale: 1.6, color: '#ffddb2' },
  }),
  subtitle('News Desk', 'Editorial', 'The vote is over.', 'news report broadcast upper blue white clear lower third', {
    fontFamily: 'Roboto Condensed', fontWeight: 700, fontSize: 68, ...top, ...paper('#153e8b', '#ffffff', 0), align: 'left',
    padding: 18, textCase: caps, finish: 'margin', finishColor: '#e73132', treatment: 'news',
  }),
  subtitle('Reading Guide', 'Editorial', 'Read it out loud.', 'language education lesson spoken word light', {
    fontFamily: 'Libre Baskerville', fontWeight: 700, fontSize: 60, ...paper('#f6faf5', '#1a252d'), padding: 22,
    highlightActive: true, activeColor: '#1a252d', activePlate: '#ffe58a', lineHeight: 1.44,
  }),
  subtitle('Pull Quote', 'Editorial', 'We had no map.', 'documentary portrait left highlight block quote', {
    fontFamily: 'Lora', fontWeight: 600, fontSize: 66, ...paper('#16171b', '#ffffff'), align: 'left', padding: 24,
    backgroundOpacity: .88, treatment: 'quote',
  }),

  subtitle('Film Dialogue', 'Cinematic', 'Are you coming?', 'classic movie white outline film translation', {
    fontFamily: 'Open Sans', fontWeight: 600, fontSize: 58, y: 90, letterSpacing: -.25, lineHeight: 1.32,
  }),
  subtitle('Festival Yellow', 'Cinematic', 'Wait for me.', 'foreign film translation yellow vintage cinema', {
    fontFamily: 'Jost', fontWeight: 500, fontSize: 64, color: '#fdfb98', letterSpacing: -2.56, y: 61,
  }),
  subtitle('Period Drama', 'Cinematic', 'You have my word.', 'classic film warm ivory serif period', {
    fontFamily: 'Cormorant Garamond', fontWeight: 700, fontSize: 76, color: '#fff1d3', italic: true, treatment: 'ornament',
  }),
  subtitle('Closed Captions', 'Cinematic', '[door closes]', 'sdh cc accessible high contrast black box sound', {
    fontFamily: 'Space Mono', fontWeight: 700, fontSize: 56, ...paper('#000000', '#ffffff', 0), lineHeight: 1.3, padding: 18,
  }),
  subtitle('Above Credits', 'Cinematic', 'Look behind you.', 'upper top translation signs credits titles', {
    fontFamily: 'Raleway', fontWeight: 600, fontSize: 54, ...top, letterSpacing: 6.48, textCase: caps, treatment: 'side-rules',
  }),
  subtitle('Midnight Blue', 'Cinematic', 'Is anyone there?', 'cool thriller night widescreen letterbox', {
    fontFamily: 'Lora', fontWeight: 600, fontSize: 62, ...paper('#101c33', '#d4efff', 0), finish: 'rules', finishColor: '#9fc3ff', padding: 19, fullWidth: true,
  }),

  spoken('Tangerine', 'Creator', 'rise_and_pop', 'Save time for detours', 'travel orange white outline reveal', travelCaption),
  spoken('Tangerine Sky', 'Creator', 'spoken_rise', 'Next stop Singapore', 'travel upper itinerary destination', {
    ...travelCaption, ...top, align: 'left',
    keyword: { ...travelCaption.keyword, italic: true, scale: 120 / 64, endingWords: 1 },
  }),
  spoken('Tangerine Plus', 'Creator', 'rise_and_pop', '1 Make the trip count', 'travel sunset contrast glass panel', {
    fontFamily: 'Poppins', fontWeight: 600, fontSize: 60, ...card, treatment: 'glass', align: 'left',
    background: true, backgroundColor: '#ffffff', backgroundOpacity: .12, backgroundBlur: 18, backgroundRadius: 21,
  }),

  spoken('Main Take', 'Creator', 'spoken_rise', 'I chose my path', 'bold white stacked talk shorts', lockStyle({
    lead: tier('Inter Tight', 700, .52, { tracking: -.03, align: 'center' }), hero: grotesk(1.6, { leading: .86, overlap: -.02 }),
    tail: tier('Inter Tight', 700, .52, { tracking: -.03, align: 'center' }), fit: .82,
  })),
  spoken('Straight Talk', 'Creator', 'clean', 'so I tried', 'centred white dialogue reels interview uppercase hook', {
    fontFamily: 'Inter Tight', fontWeight: 700, fontSize: 84, letterSpacing: -3.78, pageWords: 3,
  }),
  spoken('In My Words', 'Creator', 'spoken_fade', 'I finally did it', 'white italic personal reflection storytime', lockStyle({
    lead: aside(.63, { align: 'start' }), hero: tier('Inter Tight', 700, 1.65, { tracking: -.045, leading: .92 }),
    tail: aside(.63, { align: 'end', overlap: -.1 }), fit: .72,
  })),
  spoken('Lemon Cut', 'Creator', 'clean', 'there’s more inside', 'yellow solo hook jump cut opener', {
    fontFamily: 'Jost', fontWeight: 500, fontSize: 220, layout: 'solo', color: '#fdfb98', letterSpacing: -15.4, treatment: 'solo-fit',
  }),
  spoken('Flash Frame', 'Creator', 'impact_slam', 'plot twist', 'urgent red short hook punch', {
    fontFamily: 'Anton', fontWeight: 400, fontSize: 200, ...paper('#e5173f', '#ffffff', 0), treatment: 'reveal', textCase: caps, padding: 20, pageWords: 2,
  }),
  spoken('Name Slate', 'Editorial', 'spoken_rise', 'meet the director', 'intro black ivory title card identity', {
    ...lockStyle({
      lead: tier('Inter', 700, .56, { textCase: caps, tracking: .08 }),
      hero: tier('Bodoni Moda', 700, 1.7, { italic: true, leading: 1.1 }),
      tail: tier('Inter', 600, .56), fit: .77,
    }, { fontSize: 100, keyword: { endingWords: 1 } }),
  }),
  spoken('Red Letter', 'Editorial', 'typewriter', 'I saved your message.', 'message upper red quote typing', {
    fontFamily: 'Inter', fontWeight: 600, fontSize: 60, ...paper('#d7141f', '#ffffff', 0), ...top, align: 'left', treatment: 'reveal', padding: 24,
  }),
  spoken('Big Picture', 'Editorial', 'spoken_rise', 'the bigger question', 'condensed upper headline explainer', {
    ...pair(tier('Roboto Condensed', 700, .45, { textCase: caps, tracking: .06 }),
      tier('Anton', 400, 2, { textCase: caps, color: '#fff0d6', leading: .95 }), .87, { fontSize: 100 }),
  }),
  spoken('Lemon Lines', 'Cinematic', 'clean', 'the face you show', 'butter yellow minimalist dialogue film', {
    fontFamily: 'Jost', fontWeight: 500, fontSize: 66, color: '#fdfb98', letterSpacing: -2.2, pageWords: 5, align: 'left', width: 76,
  }),
  spoken('Off Centre', 'Cinematic', 'spoken_fade', 'we belong here', 'yellow staggered phrase portrait film', {
    ...pair(tier('Jost', 500, .65, { italic: true }),
      tier('Jost', 500, 1.8, { leading: .9, tracking: -.055, textCase: caps }), .80,
      { color: '#fdfb98', align: 'left', x: 43, width: 78 }),
  }),

  spoken('Headroom', 'Creator', 'spoken_fade', 'a little closer', 'vlog warm upper talking head voiceover', {
    fontFamily: 'Inter Tight', fontWeight: 800, fontSize: 96, ...top, autoKeyword: true, pageWords: 3, letterSpacing: -3,
    keyword: { plate: '#ff92c6', color: '#27152c' },
  }),
  spoken('Quick Cuts', 'Creator', 'clean', 'make every second count', 'top single word jump cut reaction minimalist', {
    fontFamily: 'Poppins', fontWeight: 800, fontSize: 210, layout: 'solo', alternateColor: '#fdfb98', letterSpacing: -9.45, textCase: caps,
  }),
  spoken('Cherry Drop', 'Creator', 'spoken_rise', 'time for a reset', 'berry pink bold hook stacked upper left', lockStyle({
    lead: tier('Instrument Serif', 400, .7, { italic: true, align: 'start' }),
    hero: tier('Anton', 400, 1.9, { textCase: 'uppercase', color: '#ff4d68', leading: .98, overlap: -.04 }),
    tail: tier('Instrument Serif', 400, .7, { italic: true, align: 'end', overlap: -.1 }), fit: .68,
  }, { align: 'left' })),
  spoken('Morning Mirror', 'Creator', 'smooth_fade', 'Get ready today', 'routine pink fashion beauty two lines', {
    fontFamily: 'Pinyon Script', fontWeight: 400, fontSize: 150, layout: 'phrase', autoKeyword: true, treatment: 'script', lineHeight: 1.16,
    keyword: { endingWords: 1, scale: 170 / 150, font: 'Lilita One', weight: 400, color: '#ff92c6' },
  }),
  spoken('Mint Pass', 'Creator', 'mint_tracker', 'here is the trick', 'tracking green active word highlighter tutorial', {
    fontFamily: 'DM Sans', fontWeight: 700, fontSize: 72, highlightActive: true, activeColor: '#000000', lineHeight: 1.35,
  }),
  spoken('Split Sprint', 'Creator', 'spoken_rise', 'one step at once', 'sport shorts pairs orange condensed', {
    fontFamily: 'Barlow Condensed', fontWeight: 800, fontSize: 150, layout: 'pairs', italic: true, textCase: caps, lineHeight: .82, treatment: 'sprint', y: 63, pageWords: 4,
  }),

  spoken('Cover Line', 'Editorial', 'spoken_fade', 'the city remembers us', 'serif headline stacked red feature', {
    ...pair(tier('Instrument Serif', 400, .75, { italic: true }),
      tier('Bebas Neue', 400, 2, { leading: .87, color: '#ff6f61', textCase: caps }), .84),
  }),
  spoken('Side Column', 'Editorial', 'spoken_rise', 'we took a detour', 'upper left interview pairs story', {
    fontFamily: 'Cormorant Garamond', fontWeight: 700, fontSize: 70, layout: 'stack', align: 'left', x: 24, width: 38, autoKeyword: true,
    keyword: { color: '#ffd46b', scale: 150 / 70 }, lineHeight: 1,
  }),
  spoken('Proof Sheet', 'Editorial', 'typewriter', 'read between the lines', 'white paper active word black transcript', {
    fontFamily: 'Space Mono', fontWeight: 700, fontSize: 60, ...paper('#f6ecd2', '#9b1c1c'), ...card, treatment: 'proof',
  }),
  spoken('The Byline', 'Editorial', 'smooth_fade', 'details change everything', 'two fonts fashion cream magazine headline', {
    ...pair(tier('Raleway', 600, .42, { tracking: .12, textCase: caps }),
      tier('Cormorant Garamond', 700, 1.9, { italic: true, color: '#ffd9a0' }), .81, { fontSize: 108 }),
  }),

  spoken('Soft Focus', 'Cinematic', 'smooth_fade', 'we lost track of time', 'italic lowercase montage travel diary', {
    fontFamily: 'Cormorant Garamond', fontWeight: 700, fontSize: 80, italic: true, autoKeyword: true, treatment: 'focus',
    motion: { id: 'smooth_fade', entrance: 'Blur Reveal', duration: .22 },
  }),
  spoken('Wide Release', 'Cinematic', 'smooth_fade', 'after the last train', 'wide tracking uppercase two words cinema', {
    fontFamily: 'Barlow Condensed', fontWeight: 800, fontSize: 110, textCase: caps, letterSpacing: 15.4, layout: 'pairs', treatment: 'corners', padding: 32,
    motion: { id: 'smooth_fade', level: 'character', entrance: 'Tracking', duration: .6, stagger: .008 },
  }),
  spoken('Last Light', 'Cinematic', 'spoken_fade', 'stay a little longer', 'gold one word slow serif', {
    fontFamily: 'Bodoni Moda', fontWeight: 700, fontSize: 200, layout: 'solo', italic: true, textFill: gold,
  }),
  spoken('Velour', 'Cinematic', 'blur_reveal', 'until we meet again', 'pink rose italic soft romance', {
    fontFamily: 'Great Vibes', fontWeight: 400, fontSize: 190, wrap: false, pageWords: 2, glow: true, glowColor: '#ff94c1aa', glowBlur: 30,
  }),

  spoken('Postscript', 'Handmade', 'underscore', 'that was the plan', 'pen underline handwritten mixed text', {
    fontFamily: 'Quicksand', fontWeight: 700, fontSize: 70, autoKeyword: true, layout: 'phrase', lineHeight: 1.19,
    keyword: { font: 'Caveat', weight: 700, scale: 2, color: '#ffa3cf' },
  }),
  spoken('Sun Sketch', 'Handmade', 'spoken_fade', 'find your sunshine', 'journal warm pen yellow glow chalk', {
    fontFamily: 'Caveat', fontWeight: 700, fontSize: 80, layout: 'phrase', autoKeyword: true, lineHeight: 1.16, treatment: 'trail',
    keyword: { font: 'Permanent Marker', weight: 400, scale: 2, color: '#ffd23f' },
    motion: { id: 'spoken_fade', emphasis: 'Scribble Underline', target: 'keyword', accent: '#ffd23f' },
  }),
  spoken('Laser Tape', 'Playful', 'word_pop', 'read the tiny print', 'green neon word pairs sticker', {
    fontFamily: 'Archivo Black', fontWeight: 400, fontSize: 84, layout: 'pairs', treatment: 'strips', color: '#10140a', shadow: false, lineHeight: 1.22,
  }),
  spoken('Bass Cut', 'Playful', 'impact_slam', 'wait for the sound', 'single word punch music impact', {
    fontFamily: 'Anton', fontWeight: 400, fontSize: 300, layout: 'solo', textCase: caps, color: '#52efff', finish: 'relief', finishColor: '#7622dc',
  }),

  spoken('Room to Breathe', 'Creator', 'spoken_fade', 'it feels right', 'spaced words minimalist upper storytime', {
    fontFamily: 'Raleway', fontWeight: 600, fontSize: 72, layout: 'spread', ...top, pageWords: 3, letterSpacing: 2.3,
  }),
  spoken('Night Dispatch', 'Editorial', 'typewriter', 'the city wakes up', 'typewriter print documentary reveal', {
    fontFamily: 'Space Mono', fontWeight: 700, fontSize: 60, align: 'left', layout: 'phrase', autoKeyword: true, treatment: 'cursor',
    keyword: { font: 'Cormorant Garamond', weight: 700, italic: true, scale: 130 / 60, color: '#efbe87' },
  }),
  spoken('Sodium Lights', 'Cinematic', 'smooth_fade', 'after hours', 'gold amber glow soft title night', {
    fontFamily: 'Cormorant Garamond', fontWeight: 700, fontSize: 100, color: '#fff6cf', glow: true, glowColor: '#ff9a3499', glowBlur: 16, textCase: caps, letterSpacing: 8,
  }),

  t('Headliner', 'Creator', 'impact_slam', 'this changes everything', {
    ...pair(tier('Anton', 400, .6, { textCase: caps }),
      tier('Anton', 400, 2, { color: '#ffe14a', textCase: caps, leading: .96 }), .96, { keyword: { endingWords: 1 } }),
  }),
  t('Studio Pill', 'Creator', 'glide_pill', 'follow every single word', {
    fontFamily: 'Nunito', fontWeight: 800, fontSize: 80, autoKeyword: false, activeColor: '#ffffff', highlightActive: true, inactiveColor: '#ffffff8c', lineHeight: 1.29,
  }),
  t('Tower', 'Creator', 'card_toss', 'build your empire', {
    fontFamily: 'Bebas Neue', fontWeight: 400, fontSize: 170, rowPattern: 'tower', pageWords: 3, textCase: caps, lineHeight: .8, padding: 0,
    keyword: { color: '#d9ff52', endingWords: 1 },
  }),
  t('Block Party', 'Creator', 'block_beat', 'stop right here now', {
    fontFamily: 'Archivo Black', fontWeight: 400, fontSize: 110, ...twoRows, treatment: 'blocks', textCase: caps, lineHeight: 1.13, shadow: false, letterSpacing: -3,
    motion: { id: 'block_beat', emphasis: 'None' },
  }),
  t('Magazine', 'Editorial', 'editorial_rise', 'the quiet art of focus', {
    fontFamily: 'Libre Baskerville', fontWeight: 400, fontSize: 56, layout: 'stack', lineHeight: 1.2,
    keyword: { color: '#f4c7a1', scale: 150 / 56, font: 'Bodoni Moda', weight: 700 },
  }),
  t('Two Voice', 'Editorial', 'swell', 'design is how it works', {
    ...pair(tier('Inter', 600, .64), tier('Playfair Display', 700, 1.7, { italic: true, leading: 1.14 }), .78,
      { fontSize: 100 }),
    motion: { id: 'swell', emphasis: 'None' },
  }),
  t('Plate', 'Editorial', 'sweep_bar', 'three things nobody tells you', {
    fontFamily: 'Roboto Condensed', fontWeight: 700, fontSize: 70, ...paper('#f2efe8', '#141414', 0), padding: 20, layout: 'subtitle',
    keyword: { color: '#d93a1f', font: 'Anton', weight: 400, scale: 1.5 }, textCase: caps, treatment: 'reveal',
  }),
  t('Marker Notes', 'Handmade', 'marker_swipe', 'here is the real secret', {
    fontFamily: 'Kalam', fontWeight: 700, fontSize: 90, lineHeight: 1.32, ...twoRows,
    motion: { id: 'marker_swipe', duration: .3 },
  }),
  t('Annotate', 'Handmade', 'circle_it', 'pay attention to this', {
    fontFamily: 'Quicksand', fontWeight: 700, fontSize: 66, lineHeight: 1.3, maxLines: 3, layout: 'phrase',
    keyword: { font: 'Permanent Marker', weight: 400, scale: 150 / 66 },
  }),
  t('Journal', 'Handmade', 'handwritten', 'little moments matter most', {
    fontFamily: 'Caveat', fontWeight: 700, fontSize: 101, ...twoRows, lineHeight: 1.15, align: 'left',
    keyword: { color: '#ffd9a0', font: 'Kalam', weight: 700 },
  }),
  t('Underlined', 'Handmade', 'underscore', 'one habit worth keeping', {
    fontFamily: 'Barlow Condensed', fontWeight: 800, fontSize: 100, textCase: caps, lineHeight: 1.29, ...twoRows,
    keyword: { color: '#ffd84d', italic: true }, treatment: 'underline',
  }),
  t('Title Card', 'Cinematic', 'air_kerning', 'beyond the sea', {
    ...lockStyle({
      lead: tier('Cormorant Garamond', 700, .56, { tracking: .08 }),
      hero: tier('Cormorant Garamond', 700, 1.5, { tracking: .1, color: '#e9d8b4' }),
      tail: tier('Cormorant Garamond', 700, .56, { tracking: .09, overlap: .18 }), fit: .92,
    }, { fontSize: 100, textCase: caps }),
    motion: { id: 'air_kerning', duration: .5 },
  }),
  t('Dream Haze', 'Cinematic', 'liquid_focus', 'everything felt different', {
    fontFamily: 'Instrument Serif', fontWeight: 400, fontSize: 78, glow: true, glowColor: '#ffffff66', glowBlur: 16, layout: 'stack',
    keyword: { italic: true, font: 'Bodoni Moda', weight: 700, scale: 170 / 78 },
    motion: { id: 'liquid_focus', intensity: 1.5, duration: .45 },
  }),
  t('Afterimage', 'Cinematic', 'echo_trail', 'never look back again', {
    fontFamily: 'Bebas Neue', fontWeight: 400, fontSize: 146, textCase: caps, keyword: { color: '#ff6a3d' }, lineHeight: 1.04, layout: 'pairs',
  }),
  t('Signal', 'Cinematic', 'chroma_snap', 'the future is loud', {
    fontFamily: 'Unbounded', fontWeight: 800, fontSize: 100, ...twoRows, textCase: caps, letterSpacing: -4.5, keyword: { color: '#76ecff' },
    motion: { id: 'chroma_snap', intensity: 10 / 38 },
  }),
  t('Bubblegum', 'Playful', 'jelly_drop', 'oh wow that is wild', {
    fontFamily: 'Lilita One', fontWeight: 400, fontSize: 130, ...twoRows, strokeWidth: 8, strokeColor: '#4b1d6b', shadowColor: '#ff8fd0',
    shadowBlur: 0, shadowX: 6, shadowY: 12, keyword: { color: '#ffbadd' }, color: '#fff0be',
  }),
  t('Arcade', 'Playful', 'cipher', 'level up your videos', {
    fontFamily: 'Press Start 2P', fontWeight: 400, fontSize: 80, ...twoRows, textCase: caps, glow: true, glowColor: '#2bffb399',
    glowBlur: 12, keyword: { color: '#2bffb3' }, lineHeight: 1.48,
  }),
  t('Pop Up 3D', 'Playful', 'depth_build', 'make it stand out', {
    fontFamily: 'Archivo Black', fontWeight: 400, fontSize: 130, ...twoRows, textCase: caps, keyword: { color: '#ff7644' },
    color: '#fff1ca', finish: 'relief', finishColor: '#2039a8', depth: 14,
    motion: { id: 'depth_build', emphasis: 'None' },
  }),
  t('Neon Flood', 'Playful', 'outline_flood', 'turn the volume up', {
    fontFamily: 'Barlow Condensed', fontWeight: 800, fontSize: 150, textCase: caps, autoKeyword: false, italic: true, layout: 'pairs',
    color: '#d9ff52', glow: true, glowBlur: 15, glowColor: '#d9ff5277', treatment: 'neon',
    motion: { id: 'outline_flood', accent: '#d9ff52' },
  }),

  spoken('In Frame', 'Creator', 'viewfinder', 'Keep your eyes here', 'focus brackets camera blur', {
    fontFamily: 'Inter', fontWeight: 700, fontSize: 84, letterSpacing: -2, lineHeight: 1.38, treatment: 'viewfinder',
  }),
  spoken('Turnover', 'Creator', 'rolling_label', 'Make space for play', 'violet rotating word label', {
    fontFamily: 'Poppins', fontWeight: 600, fontSize: 70, lineHeight: 1.36, autoKeyword: true, layout: 'phrase', treatment: 'rotate',
    keyword: { endingWords: 1, plate: '#7c4dff', font: 'Montserrat', weight: 800, scale: 110 / 70 },
  }),
  spoken('Green Pencil', 'Editorial', 'proof_mark', 'a different perspective', 'highlighter green print cover', {
    fontFamily: 'Inter', fontWeight: 600, fontSize: 58, ...paper('#fff9ea', '#161718', 0), ...card, layout: 'phrase', autoKeyword: true, textCase: caps,
    keyword: { font: 'Playfair Display', weight: 700, italic: true, textCase: 'none', scale: 130 / 58 },
    motion: { id: 'proof_mark', accent: '#c8ff3d' },
  }),
  spoken('Front Page', 'Editorial', 'press_run', 'the morning edition', 'newspaper red masthead', {
    fontFamily: 'Libre Baskerville', fontWeight: 400, fontSize: 60, ...paper('#fff4e1', '#211514', 0), ...card, treatment: 'double', autoKeyword: true, layout: 'phrase',
    keyword: { weight: 700, scale: 2.5, letterSpacing: -2, color: '#a81d12', endingWords: 1 },
  }),
  spoken('Gilt', 'Cinematic', 'satin', 'the summer we met', 'gold script wedding film romance', {
    ...pair(tier('Raleway', 600, .46, { tracking: .1, textCase: caps }),
      tier('Great Vibes', 400, 1.8, { leading: 1.12, fill: gold }), .72, { fontSize: 100 }),
    motion: { id: 'satin', emphasis: 'None', duration: .36 },
  }),
  spoken('Daybook', 'Handmade', 'brush_accent', 'remember this feeling', 'handwritten orange pen diary', {
    fontFamily: 'Montserrat', fontWeight: 800, fontSize: 60, ...paper('#fff5df', '#24402f', 0), ...card, textCase: caps, layout: 'phrase', autoKeyword: true,
    keyword: { font: 'Pinyon Script', weight: 400, textCase: 'none', scale: 2.5, endingWords: 1 },
  }),
  spoken('Blue Pencil', 'Handmade', 'side_note', 'tried and tested', 'cyan marker check doodle', {
    fontFamily: 'Permanent Marker', fontWeight: 400, fontSize: 90, layout: 'phrase', lineHeight: 1.43, autoKeyword: true, color: '#8af4ed',
    keyword: { endingWords: 1, color: '#ffffff', scale: 130 / 90 },
  }),
  spoken('Matinee', 'Playful', 'marquee', 'one more show', 'retro cinema butter blue', {
    fontFamily: 'Lilita One', fontWeight: 400, fontSize: 140, color: '#ffedbd', finish: 'relief', finishColor: '#10265a', autoKeyword: true,
    keyword: { endingWords: 1, color: '#ffd257' },
  }),
  spoken('Soft Serve', 'Playful', 'rubber_type', 'a little scoop', 'inflated spring ice cream', {
    fontFamily: 'Lora', fontWeight: 400, fontSize: 60, layout: 'phrase', autoKeyword: true, italic: true, lineHeight: 1.05,
    keyword: { font: 'Lilita One', weight: 400, scale: 170 / 60, color: '#9adbf5', italic: false, endingWords: 1 },
  }),
  spoken('Boardwalk', 'Playful', 'arch', 'hello sunshine', 'coastal curved vintage', {
    fontFamily: 'Abril Fatface', fontWeight: 400, fontSize: 140, color: '#fff4be', finish: 'relief', finishColor: '#a12e22', treatment: 'arch', pageWords: 3, wrap: false,
  }),
  spoken('Rush Hour', 'Creator', 'whip_pan', 'Start the clock', 'fast sport streak speed', {
    fontFamily: 'Anton', fontWeight: 400, fontSize: 130, italic: true, textCase: caps, color: '#fff5cc', pageWords: 3,
    motion: { id: 'whip_pan', duration: .18 },
  }),
  spoken('Interference', 'Artistic', 'tape_tear', 'lost signal', 'glitch scan rgb split', {
    fontFamily: 'Unbounded', fontWeight: 800, fontSize: 100, ...twoRows, color: '#faf8e8', textCase: caps, padding: 21, letterSpacing: -4.5,
    motion: { id: 'tape_tear', duration: .25 },
  }),
  spoken('Chorus', 'Artistic', 'echo_stack', 'again once more', 'repeater outline stacked', {
    fontFamily: 'Anton', fontWeight: 400, fontSize: 160, textCase: caps, lineHeight: 1.03, treatment: 'echo', layout: 'solo', padding: 0,
  }),
  spoken('Last Call', 'Artistic', 'split_flap', 'next stop home', 'departure tiles flip board airport', {
    fontFamily: 'Space Mono', fontWeight: 700, fontSize: 120, textCase: caps, layout: 'lines', rowPattern: 'tower', lineHeight: 1.04, color: '#ffe6a3', shadow: false, pageWords: 3,
  }),
  spoken('Night Scan', 'Artistic', 'dot_matrix', 'enter the void', 'pixel led grid terminal dots', {
    fontFamily: 'Press Start 2P', fontWeight: 400, fontSize: 80, ...twoRows, color: '#ff7056', lineHeight: 1.52, glow: true, glowColor: '#f5251255', glowBlur: 12,
  }),
  spoken('Loose Type', 'Artistic', 'drop_set', 'fall into place', 'gravity loose letters bounce', {
    fontFamily: 'Archivo Black', fontWeight: 400, fontSize: 130, letterSpacing: 1.3, shadowColor: '#1b111c', shadowBlur: 0, shadowX: 7, shadowY: 9,
  }),
  spoken('Acid Wash', 'Artistic', 'ink_lens', 'move in circles', 'optic ink mask circle', {
    fontFamily: 'Bodoni Moda', fontWeight: 700, fontSize: 140, layout: 'phrase', textCase: 'lowercase', color: '#e4bcff', autoKeyword: true,
    keyword: { italic: true, color: '#fffdf5', scale: 180 / 140 },
  }),
  spoken('Concertina', 'Artistic', 'fold_in', 'open the door', 'paper folding condensed', {
    fontFamily: 'Anton', fontWeight: 400, fontSize: 150, ...paper('#ee4128', '#fff4d6', 0), ...card, layout: 'pairs', lineHeight: 1.05, textCase: caps, align: 'left',
  }),
  spoken('Snap Type', 'Artistic', 'spring_track', 'watch it click', 'kinetic elastic tracking', {
    fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 130, letterSpacing: -5, color: '#d9ff52', layout: 'spread', pageWords: 3,
  }),

  edition('Cut & Paste', 'Paper & collage', 'card_toss', 'break the rules', 'zine punk streetwear magazine ransom cutout', {
    artwork: 'ransom', color: '#1c1327', inactiveColor: '#1c1327', fontFamily: 'Barlow Condensed', fontWeight: 800,
    fontSize: 110, textCase: 'uppercase', lineHeight: 1.34, tilt: 3, shadow: false, layout: 'phrase', keyword: { endingWords: 1, font: 'Permanent Marker', color: '#171426', scale: 1.07, weight: 400, letterSpacing: 0.4 },
    letterSpacing: 1.5, fullWidth: false,
  }),
  edition('Study Break', 'Paper & collage', 'handwritten', 'one more chapter', 'study vlog notes journal school booktok', {
    artwork: 'notebook', ...paper('#fff9e4', '#243c70'), fontFamily: 'Kalam', fontWeight: 700, fontSize: 90, ...twoRows, width: 72,
    padding: 40, lineHeight: 1.32,
    keyword: { color: '#a8294d', font: 'Kalam', weight: 700, scale: 1, letterSpacing: 0 }, letterSpacing: 0,
  }),
  edition('Love Letter', 'Paper & collage', 'smooth_fade', 'still thinking of you', 'romance wedding diary coquette soft heart', {
    artwork: 'valentine', ...paper('#ffe0e6', '#78223f', 28), fontFamily: 'Playfair Display', fontWeight: 700,
    fontSize: 100, ...twoRows,
    keyword: { italic: false, color: '#be1746', scale: 1.6, font: 'Great Vibes', weight: 400, letterSpacing: 0 },
    letterSpacing: -1.8, lineHeight: 1.24,
  }),
  edition('Rubber Stamp', 'Paper & collage', 'impact_slam', 'final warning', 'grunge print protest industrial bold', {
    artwork: 'stamp', fontFamily: 'Barlow Condensed', fontWeight: 800, fontSize: 120, textCase: 'uppercase',
    letterSpacing: 1.8, lineHeight: 1.14, color: '#ffe5bd',
    keyword: { color: '#ff7359', scale: 1 },
  }),

  edition('Root Access', 'Retro tech', 'terminal', 'system online', 'hacker code computer dev tutorial green crt', {
    artwork: 'terminal', ...paper('#041b12', '#85ffb5', 10), fontFamily: 'Space Mono', fontWeight: 700, fontSize: 72,
    letterSpacing: 0, textCase: 'uppercase', align: 'left',
    keyword: { color: '#defdb2' }, glow: true, glowColor: '#55ff9955', lineHeight: 1.28, glowBlur: 8,
  }),
  edition('Popup Window', 'Retro tech', 'iris_open', 'are you sure?', 'y2k old web glitch browser pixel meme', {
    artwork: 'desktop', ...paper('#eeeaff', '#231646', 0), fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 80,
    keyword: { color: '#5531c7', font: 'Space Mono', weight: 700, scale: 0.98, letterSpacing: -2.2 }, padding: 32,
    letterSpacing: -1.8, lineHeight: 1.3,
  }),
  edition('Blue Bubble', 'Retro tech', 'typewriter', 'wait for me', 'messages text bubble dm storytime chat blue', {
    artwork: 'chat', ...paper('#1355dd', '#ffffff', 60), fontFamily: 'Nunito', fontWeight: 800, fontSize: 72,
    align: 'left', x: 48, width: 78, autoKeyword: false, padding: 35, letterSpacing: -0.6, lineHeight: 1.24,
    backgroundRadius: 54, fullWidth: false,
  }),
  edition('Camcorder', 'Retro tech', 'chroma_snap', 'summer replay', 'vhs rewind film analog rec camera vlog', {
    artwork: 'tape', fontFamily: 'Space Mono', fontWeight: 400, fontSize: 80, letterSpacing: 2.2,
    textCase: 'uppercase', strokeWidth: 0,
    keyword: { color: '#fef28a' }, lineHeight: 1.35, shadowBlur: 1, width: 90,
  }),

  edition('Boarding Pass', 'Travel', 'shutter_blinds', 'next stop tokyo', 'airport plane ticket trip city itinerary', {
    artwork: 'ticket', ...paper('#f3ede3', '#222338', 10), fontFamily: 'Roboto Condensed', fontWeight: 700,
    fontSize: 72, letterSpacing: 1.8, textCase: 'uppercase',
    keyword: { endingWords: 1, color: '#be3717', font: 'Barlow Condensed', weight: 800, scale: 120 / 72, letterSpacing: 1 }, lineHeight: 1.21, width: 84,
  }),
  edition('Air Mail', 'Travel', 'editorial_rise', 'wish you were here', 'postcard holiday letter vacation abroad', {
    artwork: 'postcard', ...paper('#fff5df', '#24345d', 0), fontFamily: 'Caveat', fontWeight: 700, fontSize: 100,
    padding: 40,
    keyword: { font: 'Lora', weight: 400, italic: true, color: '#aa382e', scale: 0.86, letterSpacing: -1.2 },
    letterSpacing: 0, lineHeight: 1.19,
  }),
  edition('Scenic Route', 'Travel', 'slide_up', 'take the detour', 'road trip highway sign directions outdoors', {
    artwork: 'sign', ...paper('#075849', '#ffffff', 19), fontFamily: 'Open Sans', fontWeight: 600, fontSize: 92,
    align: 'left', padding: 36,
    keyword: { color: '#ffec87', scale: 1 }, letterSpacing: -1.2, lineHeight: 1.3,
  }),
  edition('True North', 'Travel', 'air_kerning', 'beyond the ridge', 'hiking luxury documentary nature minimal adventure', {
    artwork: 'compass', fontFamily: 'Bodoni Moda', fontWeight: 700, fontSize: 100, textCase: 'uppercase',
    letterSpacing: 4,
    keyword: { color: '#ffe2a0', font: 'Cormorant Garamond', weight: 700, scale: 1, letterSpacing: 2.4 },
    lineHeight: 1.21,
  }),

  edition('Photo Finish', 'Sports & gaming', 'seam_join', 'full throttle', 'motorsport racing cars f1 speed', {
    artwork: 'finish', ...paper('#ff522c', '#160e0c', 0), fontFamily: 'Barlow Condensed', fontWeight: 800,
    fontSize: 130, textCase: 'uppercase',
    keyword: { color: '#fffbea', scale: 1 }, lineHeight: 1.06, letterSpacing: 0.6, italic: true,
  }),
  edition('Varsity', 'Sports & gaming', 'punch_in', 'home team', 'basketball college jersey baseball gym workout', {
    artwork: 'varsity', fontFamily: 'Archivo Black', fontWeight: 400, fontSize: 140, color: '#ffe29b',
    textCase: 'uppercase', strokeWidth: 7, strokeColor: '#15234e', shadowColor: '#fa7154', shadowY: 11, shadowBlur: 0,
    keyword: { color: '#fffdf7', letterSpacing: 1, scale: 1 }, letterSpacing: -2.7, finish: 'relief',
    finishColor: '#15234e', lineHeight: 1.05,
  }),
  edition('Combo Meter', 'Sports & gaming', 'jelly_drop', 'perfect combo', 'esports gaming arcade stream hud health bar', {
    artwork: 'combo', fontFamily: 'Lilita One', fontWeight: 400, fontSize: 120, textCase: 'uppercase', strokeWidth: 5,
    strokeColor: '#101125',
    keyword: { color: '#a6ff3d', font: 'Press Start 2P', weight: 400, scale: 0.65, letterSpacing: 0.4 },
    letterSpacing: 1.8, tilt: 3,
  }),
  edition('Match Point', 'Sports & gaming', 'stagger', 'what a save', 'football score replay highlight soccer tennis broadcast', {
    artwork: 'score', ...paper('#201650', '#ffffff', 0), fontFamily: 'Space Mono', fontWeight: 700, fontSize: 72,
    align: 'center', textCase: 'uppercase', letterSpacing: -1.2,
    keyword: { color: '#34ffcd', font: 'Barlow Condensed', weight: 800, scale: 110 / 72, letterSpacing: 1 },
    lineHeight: 1.31,
  }),

  edition('Soundcheck', 'Music & lyrics', 'sing_along', 'feel the bass', 'karaoke audio podcast rhythm club spectrum', {
    artwork: 'equalizer', fontFamily: 'Anton', fontWeight: 400, fontSize: 140, textCase: 'uppercase', strokeWidth: 0,
    strokeColor: '#140d33', letterSpacing: 0.5, autoKeyword: false, layout: 'pairs', lineHeight: 1.04, fullWidth: false, padding: 0,
  }),
  edition('Needle Drop', 'Music & lyrics', 'smooth_fade', 'on repeat', 'vinyl jazz lofi playlist record soul', {
    artwork: 'vinyl', ...paper('#271713', '#ffe6c6', 100), fontFamily: 'Abril Fatface', fontWeight: 400, fontSize: 96,
    keyword: { color: '#ffac7a', italic: true, font: 'Libre Baskerville', weight: 400, scale: 0.87, letterSpacing: -0.9 },
    padding: 32, letterSpacing: -1.7, lineHeight: 1.21,
  }),
  edition('Backstage', 'Music & lyrics', 'block_beat', 'one more song', 'festival concert wristband tour band pass', {
    artwork: 'wristband', ...paper('#181324', '#ffffff', 0), fontFamily: 'Bebas Neue', fontWeight: 400, fontSize: 110,
    textCase: 'uppercase', letterSpacing: 6, autoKeyword: false, lineHeight: 1.18,
  }),
  edition('Cherry Ribbon', 'Paper & collage', 'spoken_rise', 'cherry season', 'food review red brush upper banner', {
    artwork: 'ribbon', fontFamily: 'Lilita One', fontWeight: 400, fontSize: 110, layout: 'subtitle',
    align: 'center', letterSpacing: 0.4, shadow: false, autoKeyword: false, lineHeight: 1.12, ...top,
  }),
  edition('Wishing Hour', 'Travel', 'smooth_fade', 'a little magic', 'stars vlog sparkle italic travel diary', {
    artwork: 'twinkle', fontFamily: 'Pinyon Script', fontWeight: 400, italic: false, fontSize: 150, layout: 'subtitle', wrap: false, pageWords: 3,
    color: '#fffcf3', autoKeyword: false, shadowColor: '#181429', letterSpacing: 0,
    lineHeight: 1.29,
  }),
  edition('Talk Back', 'Paper & collage', 'smooth_fade', 'What if we tried?', 'speech bubble comic dialogue', {
    ...paper('#fffee9', '#21152b', 44), artwork: 'speech', fontFamily: 'Nunito', fontWeight: 800,
    width: 80, padding: 32, fontSize: 80, layout: 'subtitle', autoKeyword: false, letterSpacing: -1.1,
    lineHeight: 1.21,
  }),
  edition('Point Card', 'Editorial', 'spoken_fade', '1 Make a clear plan', 'number list explainer step chapter burgundy', {
    artwork: 'point', layout: 'subtitle', align: 'left', width: 82, fontSize: 66,
    fontFamily: 'Poppins', fontWeight: 600, background: true, backgroundColor: '#510f26', backgroundOpacity: .82,
    backgroundRadius: 16, padding: 24, autoKeyword: false, shadow: false, letterSpacing: -1.2, lineHeight: 1.2,
  }),
  edition('Look It Up', 'Retro tech', 'typewriter', 'where to start', 'search bar query tutorial browser', {
    artwork: 'finder', ...paper('#fffdf6', '#211f30', 60), fontFamily: 'Open Sans', fontWeight: 600, fontSize: 64,
    autoKeyword: false, padding: 19, layout: 'subtitle', letterSpacing: -0.7, lineHeight: 1.28, width: 86,
  }),
  edition('Paste Up', 'Paper & collage', 'spoken_rise', 'make it yours', 'rough torn paper orange ink print', {
    artwork: 'torn', fontFamily: 'Anton', fontWeight: 400, fontSize: 130, letterSpacing: 0.5, color: '#2a1624',
    shadow: false,
    keyword: { color: '#b53416', font: 'Permanent Marker', weight: 400, scale: 1.07, letterSpacing: 0 },
    layout: 'subtitle', lineHeight: 1.17, textCase: 'uppercase',
  }),
  edition('Starfall', 'Music & lyrics', 'tidal', 'under your spell', 'dreamy pop kpop synth celestial orbit stars ethereal', {
    artwork: 'orbit', fontFamily: 'Instrument Serif', fontWeight: 400, fontSize: 140, textCase: 'lowercase',
    glow: true, glowColor: '#be87ff99', glowBlur: 14,
    keyword: { endingWords: 1, italic: true, color: '#ffdaff', scale: 1, font: 'Bodoni Moda', weight: 700, letterSpacing: -1.7 },
    letterSpacing: 0.7, lineHeight: 1.28, italic: true, fullWidth: false,
  }),
];

const LOCKUPS: Template[] = [
  lock('Staircase', 'Creator', 'word_cut', 'who believed in me', 'creator bold italic', {
    lead: aside(.52, { align: 'start' }), hero: grotesk(1.6, { leading: .86, overlap: -.06 }),
    tail: aside(.52, { align: 'end', overlap: -.25 }), fit: .84,
  }),
  lock('Butter Hero', 'Creator', 'word_cut', 'every single person', 'yellow tight minimal', {
    lead: tier('Jost', 500, .57, { align: 'start', tracking: -.04 }),
    hero: tier('Jost', 500, 1.7, { tracking: -.07, leading: .84, overlap: -.04 }),
    tail: tier('Jost', 500, .57, { align: 'end', tracking: -.04, overlap: -.1 }), fit: .8, maxGrow: 2.2,
  }, { color: '#fdfb98', inactiveColor: '#fdfb98', shadowBlur: 10, shadowY: 2 }),
  lock('Tight Stack', 'Creator', 'lockup_pop', 'and I lied to my', 'talking head heavy', {
    lead: grotesk(.64, { align: 'start' }), hero: grotesk(1.65, { leading: .84, overlap: -.025 }),
    tail: grotesk(.64, { align: 'end', overlap: -.08 }), fit: .74,
  }, { treatment: 'compact' }),
  lock('Red Motion', 'Cinematic', 'lockup_pop', 'this is MOTION in action', 'serif condensed red', {
    lead: tier('Instrument Serif', 400, .62, { italic: true, align: 'center' }),
    hero: tier('Anton', 400, 1.9, { textCase: 'uppercase', color: '#e5173f', leading: 1, overlap: 0, tracking: .005 }),
    tail: tier('Instrument Serif', 400, .62, { italic: true, align: 'center', overlap: -.1 }), fit: .82,
  }),
  lock('Spark', 'Editorial', 'lockup_pop', 'find the SPARK in you', 'italic serif yellow', {
    lead: tier('Instrument Serif', 400, .68, { italic: true, align: 'start' }),
    hero: tier('Montserrat', 800, 1.3, { textCase: 'uppercase', color: '#ffe14a', tracking: -.02, overlap: -.02 }),
    tail: tier('Instrument Serif', 400, .68, { italic: true, align: 'end', overlap: -.06 }), fit: .7,
  }),
  lock('Magenta Loud', 'Creator', 'lockup_pop', 'people who genuinely think', 'magenta giant', {
    lead: grotesk(.56), hero: grotesk(1.9, { color: '#e0107a', tracking: -.045, leading: .94, overlap: .025 }),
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
    tail: tier('Montserrat', 800, .55, { tracking: -.02, overlap: .06 }), fit: .81,
  }),
  lock('Gold Rush', 'Cinematic', 'lockup_pop', 'make it COUNT today', 'gold gradient serif', {
    lead: tier('Cormorant Garamond', 700, .6, { textCase: 'uppercase', tracking: .06 }),
    hero: tier('Bodoni Moda', 700, 1.5, { textCase: 'uppercase', fill: gold, overlap: -.02, leading: 1.05 }),
    tail: tier('Cormorant Garamond', 700, .6, { textCase: 'uppercase', tracking: .06, overlap: -.08 }), fit: .72,
  }),
];
TEMPLATES.push(...LOCKUPS);

const editorial = new Map(TEMPLATES.filter(t => t.category === 'Editorial').map(t => [t.id, t.animationId]));
