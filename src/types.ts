/** Shared data schema. Mirror these shapes in the Python (Pydantic) backend. Times are in seconds. */
export interface Word {
  id: string;
  text: string;
  /** Exact original while showing Latin letters, plus any custom spelling. */
  devanagari?: string; // Legacy native text
  nativeText?: string;
  generatedRoman?: string;
  /** Original anchors for a joined spelling, or the IDs to join on the next switch. */
  nativeParts?: Word[];
  romanJoin?: { ids: string[]; text: string };
  customRoman?: string;
  romanOverride?: { source: string; text: string };
  start: number;
  end: number;
  highlight?: boolean;
  animationId?: string;
  /** Model probability for a transcribed word, 0..1. */
  confidence?: number;
}

export interface Caption {
  id: string;
  start: number;
  end: number;
  words: Word[];
  styleId: string;
  animationId: string;
  speaker?: string;
  /** True once a person has changed this caption by hand. */
  edited?: boolean;
  styleOverride?: Partial<CaptionStyle>;
}

export type Align = 'left' | 'center' | 'right';
export type Anchor = 'top' | 'middle' | 'bottom';

export interface KeywordStyle {
  /** Emphasize the ending instead of one word. Zero adapts to the phrase length. */
  endingWords?: number;
  strokeWidth?: number;
  strokeColor?: string;
  font?: string;
  weight?: number;
  letterSpacing?: number;
  scale?: number;
  italic?: boolean;
  color?: string;
  textCase?: 'none' | 'uppercase' | 'lowercase';
  plate?: string;
}

/** One voice inside a lockup. Sizes are multiples of the style's fontSize. */
export interface LockupTier {
  font: string;
  weight: number;
  italic?: boolean;
  size: number;
  /** Letter spacing in em, so it scales with the tier. */
  tracking: number;
  /** Line height of this tier. */
  leading?: number;
  /** Top margin in em of this tier. Negative values overlap the tier above. */
  overlap?: number;
  align: 'start' | 'center' | 'end';
  color?: string;
  textCase?: 'none' | 'uppercase' | 'lowercase';
  /** CSS gradient painted into the glyphs. */
  fill?: string;
  /** CSS colour for a soft halo. */
  glow?: string;
}
export interface Lockup {
  lead: LockupTier;
  hero: LockupTier;
  tail: LockupTier;
  /** Share of the caption box the hero line should fill, 0..1. */
  fit: number;
  /** Upper limit on how far a short hero word may grow. */
  maxGrow?: number;
}

export type CaptionArtwork =
  | 'speech' | 'point'
  | 'finder' | 'torn' | 'ribbon' | 'twinkle'
  | 'ransom' | 'notebook' | 'valentine' | 'stamp'
  | 'terminal' | 'desktop' | 'chat' | 'tape'
  | 'ticket' | 'postcard' | 'sign' | 'compass'
  | 'finish' | 'varsity' | 'combo' | 'score'
  | 'equalizer' | 'vinyl' | 'wristband' | 'orbit';

export interface CaptionStyle {
  /** Optional presentation settings. Omitted by projects saved before the redesign. */
  motion?: Pick<AnimationPreset, 'id'> & Partial<Pick<AnimationPreset,
    'level' | 'duration' | 'stagger' | 'target' | 'emphasis' | 'accent' | 'intensity' | 'entrance' | 'y' | 'scale' | 'opacity'>>;
  pageWords?: number;
  rowPattern?: 'balanced' | 'tower';
  fullWidth?: boolean;
  alternateColor?: string;
  activePlate?: string;
  textFill?: string;
  depth?: number;
  treatment?: 'news' | 'quote' | 'ornament' | 'side-rules' | 'travel' | 'glass' | 'solo-fit'
    | 'reveal' | 'script' | 'sprint' | 'proof' | 'focus' | 'corners' | 'trail' | 'strips'
    | 'cursor' | 'blocks' | 'underline' | 'neon' | 'viewfinder' | 'rotate' | 'double' | 'arch' | 'echo' | 'compact';
  artwork?: CaptionArtwork;
  hideArtwork?: boolean;
  id: string;
  name: string;
  fontFamily: string;
  fontWeight: number;
  italic?: boolean;
  fontSize: number; // px on a 1080p composition
  letterSpacing: number;
  lineHeight: number;
  align: Align;
  textCase: 'none' | 'uppercase' | 'lowercase';
  wrap: boolean;
  maxLines: number;
  color: string;
  highlightActive: boolean;
  activeColor: string;
  inactiveColor: string;
  strokeColor: string;
  strokeWidth: number;
  shadow: boolean;
  shadowColor: string;
  shadowBlur: number;
  shadowX: number;
  shadowY: number;
  glow: boolean;
  glowColor: string;
  glowBlur: number;
  background: boolean;
  backgroundColor: string;
  backgroundOpacity: number;
  backgroundRadius: number;
  backgroundBlur: number;
  blur: number;
  opacity: number;
  x: number; // % of frame width
  y: number; // % of frame height
  anchor: Anchor;
  width: number; // % of frame width
  /** 'subtitle' balances wrapped lines. 'stack' gives keywords their own line. */
  layout?: 'lines' | 'subtitle' | 'stack' | 'solo' | 'pairs' | 'steps' | 'spread' | 'phrase' | 'bracket' | 'lockup';
  /** Three-tier type lockup, used when layout is 'lockup'. */
  lockup?: Lockup;
  /** Alternating word rotation in degrees. */
  tilt?: number;
  /** Pick a word or ending phrase when no words are marked by hand. */
  autoKeyword?: boolean;
  keyword?: KeywordStyle;
  finish?: 'relief' | 'press' | 'speed' | 'rules' | 'margin' | 'plinth';
  finishColor?: string;
  height: number; // % of frame height, 0 = fit content
  safeMargin: number; // %
  padding: number;
}

export type AnimationLevel = 'caption' | 'word' | 'character';
export type Entrance = 'None' | 'Fade' | 'Pop' | 'Bounce' | 'Slide Up' | 'Slide Down' | 'Zoom In' | 'Zoom Out' | 'Typewriter' | 'Blur Reveal' | 'Flip' | 'Split Reveal'
  | 'Rise and Pop'
  | 'Tape Tear' | 'Echo Stack' | 'Split Flap' | 'Rubber Type' | 'Arch' | 'Dot Matrix'
  | 'Drop Set' | 'Whip Pan' | 'Rolling Label' | 'Fold In' | 'Ink Lens' | 'Spring Track'
  | 'Slam' | 'Toss' | 'Jelly' | 'Mask Rise' | 'Sweep Bar' | 'Iris' | 'Ink Write' | 'Cascade' | 'Liquid' | 'Tracking'
  | 'Shutter' | 'Decode' | 'Cursor Type' | 'Split Join' | 'Echo Trail' | 'Chroma Snap' | 'Depth Build';
export type Emphasis = 'None' | 'Punch' | 'Shake' | 'Elastic' | 'Color Shift' | 'Karaoke' | 'Highlight Box' | 'Underline'
  | 'Viewfinder'
  | 'Glide Pill' | 'Marker' | 'Scribble Circle' | 'Scribble Underline' | 'Focus Pull' | 'Wave' | 'Outline Fill' | 'Keyword Swell' | 'Lift';
export type Exit = 'None' | 'Fade Out' | 'Slide Out' | 'Zoom Out' | 'Blur Out' | 'Scale Down' | 'Mask Drop' | 'Letter Fall' | 'Wipe Out' | 'Dissolve Up' | 'Collapse';
export type AnimationCategory = 'Kinetic' | 'Letters' | 'Reveals' | 'Highlights' | 'Hand-drawn' | 'Layered' | 'Basics';
export type Easing = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'back' | 'elastic' | 'bounce';
export type Direction = 'up' | 'down' | 'left' | 'right';

export interface AnimationPreset {
  id: string;
  name: string;
  builtIn?: boolean;
  level: AnimationLevel;
  category?: AnimationCategory;
  /** Which word the emphasis acts on. Defaults to the spoken word. */
  target?: 'spoken' | 'keyword';
  /** 'spoken' starts each word when it is said; 'stagger' starts units one after another. */
  timing: 'spoken' | 'stagger';
  entrance: Entrance;
  emphasis: Emphasis;
  exit: Exit;
  duration: number;
  exitDuration: number;
  delay: number;
  stagger: number;
  easing: Easing;
  scale: number; // entrance start scale
  opacity: number; // entrance start opacity
  x: number; // entrance start offset, px at 1080p
  y: number;
  rotation: number; // entrance start rotation, degrees
  intensity: number; // 0..2
  direction: Direction;
  accent: string;
}

export interface MediaInfo {
  name: string;
  type: string;
  size: number;
  duration: number;
  width: number;
  height: number;
  fps: number | null;
  hasAudio: boolean | null;
  waveform: number[];
}

export interface TranscriptionSettings {
  /** 'auto' lets the backend pick a model that suits this computer. */
  engine?: 'auto' | 'whisper' | 'core' | 'flex';
  mode?: 'native' | 'mixed' | 'romanized';
  model: 'auto' | 'tiny' | 'base' | 'small' | 'medium' | 'large';
  language: string;
  device: 'cuda' | 'cpu';
  computeType: 'float16' | 'int8_float16' | 'int8';
  wordTimestamps: boolean;
  vadFilter: boolean;
  diarization: boolean;
  initialPrompt: string;
  /** Refine word times with WhisperX, when the backend has it. */
  align?: boolean;
}

export interface GroupingSettings {
  mode: 'words' | 'sentence';
  wordsPerCaption: number;
  maxChars: number; // per line
  maxWords: number;
  minDuration: number;
  maxDuration: number;
  gap: number;
}

export interface ExportSettings {
  kind: 'video' | 'overlay';
  format: 'MP4' | 'MOV' | 'WebM';
  codec: 'H.264' | 'H.265' | 'VP9' | 'ProRes 4444';
  resolution: 'Original' | '720p' | '1080p' | '4K' | 'Custom';
  customWidth: number;
  customHeight: number;
  frameRate: 'Original' | '24' | '25' | '30' | '50' | '60';
  quality: number; // CRF
  burnIn: boolean;
}

export interface ExportRecord {
  error?: string;
  id: string;
  createdAt: number;
  label: string;
  status: 'queued' | 'rendering' | 'completed' | 'simulated' | 'failed' | 'cancelled';
  progress: number;
  url?: string;
  job?: unknown;
}

export interface Project {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  media: MediaInfo | null;
  duration: number;
  transcription: TranscriptionSettings;
  transcriptSource: 'none' | 'sample' | 'imported' | 'manual' | 'backend';
  grouping: GroupingSettings;
  detectedLanguage?: string;
  captions: Caption[];
  styles: CaptionStyle[];
  motionPresets?: AnimationPreset[];
  exports: ExportRecord[];
}
