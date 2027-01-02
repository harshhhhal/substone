import { nameStyle } from '../Prompt';
import { useRef, useState } from 'react';
import type { AnimationPreset, CaptionStyle, KeywordStyle } from '../../types';
import { useEditor, focusCaption, styleOf } from '../../store/editor';
import { useApp, useAnimations, findAnimation } from '../../store/app';
import { BUILT_IN_ANIMATIONS, EASINGS, EMPHASES, ENTRANCES, EXITS } from '../../lib/animation';
import { templateMotion } from '../../lib/templates';
import { BUILT_IN_FONTS } from '../../lib/styles';
import { uid } from '../../lib/util';
import { Thumb } from '../Thumb';
import { Button, Color, Disclosure, IconButton, Num, Segmented, Select, Slider, Swatch, Toggle } from '../ui';

export function Inspector({ onBrowseMotion, onClose }: { onBrowseMotion: () => void; onClose: () => void }) {
  const [tab, setTab] = useState<'design' | 'motion'>('design');
  const previewing = useEditor(s => !!s.audition);
  return (
    <aside className="flex w-[300px] shrink-0 flex-col border-l border-line bg-panel max-xl:w-[256px]" aria-label="Properties">
      <div className="flex items-center gap-1 p-2">
        <Segmented className="flex-1" label="Properties" value={tab} onChange={setTab} options={[{ id: 'design', text: 'Design' }, { id: 'motion', text: 'Motion' }]} />
        <IconButton icon="closeRight" label="Hide properties" onClick={onClose} />
      </div>
      {previewing && <p className="m-3 rounded-lg bg-raised p-3 text-xs" role="status">Apply or cancel the preview to edit these settings.</p>}
      <div key={tab} inert={previewing} className={`property-body min-h-0 flex-1 overflow-auto ${previewing ? 'opacity-50' : ''}`}>{tab === 'design' ? <Design /> : <Motion onBrowse={onBrowseMotion} />}</div>
    </aside>
  );
}

function Design() {
  const project = useEditor((s) => s.project)!;
  const { selected, time, edit } = useEditor();
  const { fonts, favoriteFonts, importFont, deleteFont, toggleFavorite, notify } = useApp();
  const selectionOnly = useEditor(s => s.selectionOnly);
  const input = useRef<HTMLInputElement>(null);
  const caption = focusCaption(project, selected, time);
  const own = selectionOnly && selected.length > 0;
  const s = own ? styleOf(project.styles, caption) : project.styles.find((x) => x.id === caption?.styleId) ?? project.styles[0];

  const set = (patch: Partial<CaptionStyle>) => edit((d) => own
    ? { captions: d.captions.map((c) => (selected.includes(c.id) ? { ...c, styleOverride: { ...c.styleOverride, ...patch } } : c)) }
    : { styles: d.styles.map((x) => (x.id === s.id ? { ...x, ...patch } : x)) }, `style:${s.id}:${own}:${Object.keys(patch).join()}`);
  const kw = s.keyword ?? {};
  const setKw = (patch: Partial<KeywordStyle>) => set({ keyword: { ...kw, ...patch } });

  const num = (label: string, key: keyof CaptionStyle, min: number, max: number, step = 1) => <Slider label={label} value={(s[key] as number) ?? 0} min={min} max={max} step={step} onChange={(v) => set({ [key]: v })} />;
  const color = (label: string, key: keyof CaptionStyle) => <Color label={label} value={s[key] as string} onChange={(v) => set({ [key]: v })} />;
  const toggle = (label: string, key: keyof CaptionStyle) => <Toggle label={label} value={!!s[key]} onChange={(v) => set({ [key]: v })} />;

  const all = [...fonts.map((f) => f.family), ...BUILT_IN_FONTS];
  const ordered = [...new Set([s.fontFamily, ...favoriteFonts.filter((f) => all.includes(f)), ...all])];
  const fav = favoriteFonts.includes(s.fontFamily);

  return <>
    <div className="design-controls space-y-3 px-4 pt-1 pb-4">
      <div>
        <div className="style-label"><span>Style</span><strong data-testid="style-name" title={s.name}>{s.name}</strong></div>
        <Segmented label="Changes apply to" value={own ? 'selection' : 'style'} onChange={(v) => { if (v === 'selection' && !selected.length) return notify('Select a caption first.'); useEditor.setState({ selectionOnly: v === 'selection' }); }}
          options={[{ id: 'style', text: 'Whole style' }, { id: 'selection', text: selected.length > 1 ? `Selected (${selected.length})` : 'Selected only' }]} />
        {caption?.styleOverride && <button type="button" className="mt-1.5 text-mute underline hover:text-ink" onClick={() => edit((d) => ({ captions: d.captions.map((c) => (c.id === caption.id || selected.includes(c.id) ? { ...c, styleOverride: undefined } : c)) }))}>Remove caption overrides</button>}
      </div>
      <div className="font-row flex gap-1">
        <select aria-label="Family" className="flex-1" style={{ fontFamily: `"${s.fontFamily}"` }} value={s.fontFamily} onChange={(e) => set({ fontFamily: e.target.value })}>
          {ordered.map((f) => <option key={f} value={f}>{favoriteFonts.includes(f) ? `★ ${f}` : f}</option>)}
        </select>
        <IconButton icon="star" filled={fav} label={fav ? 'Remove from favourites' : 'Add to favourites'} aria-pressed={fav} onClick={() => toggleFavorite(s.fontFamily)} />
        <IconButton icon="upload" label="Import TTF or OTF" onClick={() => input.current!.click()} />
        <input ref={input} type="file" accept=".ttf,.otf" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { set({ fontFamily: await importFont(f) }); } catch (err) { notify((err as Error).message); } }} />
      </div>
      {num('Size', 'fontSize', 16, 240)}
      <div className="flex gap-2">
        <Segmented className="flex-1" label="Alignment" value={s.align} onChange={(align) => set({ align })} options={[{ id: 'left', icon: 'left', title: 'Align left' }, { id: 'center', icon: 'center', title: 'Align centre' }, { id: 'right', icon: 'right', title: 'Align right' }]} />
        <Segmented className="flex-1" label="Case" value={s.textCase} onChange={(textCase) => set({ textCase })} options={[{ id: 'none', text: 'Aa', title: 'As typed' }, { id: 'uppercase', text: 'AA', title: 'Uppercase' }, { id: 'lowercase', text: 'aa', title: 'Lowercase' }]} />
      </div>
      <Segmented label="Position" value={s.y < 30 ? 'top' : s.y > 68 ? 'bottom' : 'middle'} onChange={(anchor) => set({ x: 50, y: { top: 14, middle: 50, bottom: 86 }[anchor], anchor })}
        options={[{ id: 'top', icon: 'top', title: 'Top' }, { id: 'middle', icon: 'middle', title: 'Middle' }, { id: 'bottom', icon: 'bottom', title: 'Bottom' }]} />
      <div className="color-row flex justify-between px-1">
        <Swatch label="Text" value={s.color} onChange={(v) => set({ color: v, inactiveColor: v })} />
        <Swatch label="Keyword" value={kw.color ?? s.activeColor} onChange={(v) => setKw({ color: v })} />
        <Swatch label="Spoken" value={s.activeColor} onChange={(v) => set({ activeColor: v, highlightActive: true, inactiveColor: s.highlightActive ? s.inactiveColor : s.color })} />
        <Swatch label="Outline" value={s.strokeColor} onChange={(v) => set({ strokeColor: v, strokeWidth: s.strokeWidth || 4 })} />
      </div>
    </div>

    {s.layout === 'lockup' && s.lockup && <Disclosure title="Lockup">
      {(['lead', 'hero', 'tail'] as const).map(role => {
        const spec = s.lockup!;
        const tier = spec[role];
        const update = (patch: Partial<typeof tier>) => set({ lockup: { ...spec, [role]: { ...tier, ...patch } } });
        const name = { lead: 'Lead', hero: 'Hero', tail: 'Trailer' }[role];
        return <div key={role} className="space-y-2">
          <Select label={name + ' face'} value={tier.font} options={ordered.map(f => [f, f])}
            onChange={font => update({ font })} />
          <Color label={name + ' colour'} value={tier.color ?? s.color} onChange={color => update({ color, fill: undefined })} />
        </div>;
      })}
      <Slider label="Hero width" min={.3} max={1} step={.01} value={s.lockup.fit}
        onChange={fit => set({ lockup: { ...s.lockup!, fit } })} />
    </Disclosure>}
    <Disclosure title="Typography">
      <Select label="Weight" value={s.fontWeight} onChange={(v) => set({ fontWeight: v })} options={[[300, 'Light'], [400, 'Regular'], [500, 'Medium'], [600, 'Semibold'], [700, 'Bold'], [800, 'Extra bold'], [900, 'Black']]} />
      {num('Letter spacing', 'letterSpacing', -5, 30, 0.5)}{num('Line spacing', 'lineHeight', 0.8, 2.4, 0.05)}{num('Maximum lines', 'maxLines', 1, 5)}
      <Select label="Print effect" value={s.finish ?? ''} options={[['', 'None'], ['relief', 'Raised type'], ['press', 'Offset ink'], ['speed', 'Speed lines'], ['rules', 'Fine rules'], ['margin', 'Margin line'], ['plinth', 'Hard shadow']]}
        onChange={v => set({ finish: v || undefined })} />
      {s.finish && <Color label="Effect colour" value={s.finishColor ?? '#ffd84d'} onChange={finishColor => set({ finishColor })} />}
      {toggle('Wrap text', 'wrap')}
      {toggle('Italic', 'italic')}
      <Select label="Layout" value={s.layout ?? 'lines'} options={[
        ['lines', 'Lines'], ['subtitle', 'Balanced subtitles'], ['stack', 'Stacked keywords'],
        ['solo', 'One word at a time'], ['pairs', 'Word pairs'], ['steps', 'Staggered lines'], ['spread', 'Spaced words'],
        ['phrase', 'Grouped highlights'], ['bracket', 'Offset highlights'],
        ...(s.lockup ? [['lockup', 'Tiered lockup'] as [NonNullable<typeof s.layout>, string]] : []),
      ]} onChange={(layout) => set({ layout })} />
      {num('Word tilt', 'tilt', 0, 10, 0.5)}
      {fonts.map((f) => <div key={f.id} className="flex items-center justify-between"><span className="truncate">{f.family}</span><IconButton icon="trash" size={13} label={`Remove ${f.family}`} onClick={() => void deleteFont(f.id)} /></div>)}
    </Disclosure>
    <Disclosure title="Keywords">
      <Toggle label="Pick automatically" value={!!s.autoKeyword} onChange={(autoKeyword) => set({ autoKeyword })} />
      {s.autoKeyword && <Select label="Emphasis" value={kw.endingWords ?? -1}
        options={[[-1, 'Strongest word'], [0, 'Ending phrase'], [1, 'Last word'], [2, 'Last 2 words'], [3, 'Last 3 words']]}
        onChange={v => setKw({ endingWords: v < 0 ? undefined : v })} />}
      <Select label="Font" value={kw.font ?? ''} options={[['', 'Same as text'], ...all.map((f): [string, string] => [f, f])]} onChange={(font) => setKw({ font: font || undefined })} />
      <Slider label="Keyword size" value={kw.scale ?? 1} min={0.6} max={2.6} step={0.05} onChange={(scale) => setKw({ scale })} />
      <Toggle label="Separate spacing" value={kw.letterSpacing !== undefined} onChange={on => setKw({ letterSpacing: on ? s.letterSpacing : undefined })} />
      {kw.letterSpacing !== undefined && <Slider label="Keyword spacing" value={kw.letterSpacing} min={-5} max={30} step={.5} onChange={letterSpacing => setKw({ letterSpacing })} />}
      <Select label="Keyword weight" value={kw.weight ?? 0} options={[[0, 'Same as text'], [400, 'Regular'], [500, 'Medium'], [600, 'Semibold'], [700, 'Bold'], [800, 'Extra bold'], [900, 'Black']]}
        onChange={weight => setKw({ weight: weight || undefined })} />
      <Select label="Keyword case" value={kw.textCase ?? 'inherit'} options={[['inherit', 'Same as text'], ['none', 'As typed'], ['uppercase', 'Uppercase'], ['lowercase', 'Lowercase']]}
        onChange={textCase => setKw({ textCase: textCase === 'inherit' ? undefined : textCase })} />
      <Toggle label="Italic" value={kw.italic ?? !!s.italic} onChange={(italic) => setKw({ italic })} />
      <Toggle label="Separate outline" value={kw.strokeWidth !== undefined}
        onChange={on => setKw({ strokeWidth: on ? s.strokeWidth || 2 : undefined })} />
      {kw.strokeWidth !== undefined && <>
        <Color label="Keyword outline" value={kw.strokeColor ?? s.strokeColor} onChange={strokeColor => setKw({ strokeColor })} />
        <Slider label="Keyword outline width" min={0} max={12} step={.5} value={kw.strokeWidth} onChange={strokeWidth => setKw({ strokeWidth })} />
      </>}
      <Toggle label="Backing plate" value={!!kw.plate} onChange={(on) => setKw({ plate: on ? '#2f6bff' : undefined })} />
      {kw.plate && <Color label="Plate colour" value={kw.plate} onChange={(plate) => setKw({ plate })} />}
      <p className="text-mute">Mark words in Captions to override automatic emphasis. Grouped and offset layouts keep adjacent marked words together.</p>
    </Disclosure>
    <Disclosure title="Colour, outline and background">
      {toggle('Highlight spoken word', 'highlightActive')}{color('Unspoken words', 'inactiveColor')}
      {num('Outline width', 'strokeWidth', 0, 24, 0.5)}
      {s.artwork && <Toggle label="Template artwork" value={!s.hideArtwork} onChange={(visible) => set({ hideArtwork: !visible })} />}
      {toggle('Background', 'background')}
      {s.background && <>{color('Background colour', 'backgroundColor')}{num('Background opacity', 'backgroundOpacity', 0, 1, 0.05)}{num('Corners', 'backgroundRadius', 0, 60)}{num('Background blur', 'backgroundBlur', 0, 40)}</>}
    </Disclosure>
    <Disclosure title="Shadow and glow">
      {toggle('Shadow', 'shadow')}
      {s.shadow && <>{color('Shadow colour', 'shadowColor')}{num('Shadow blur', 'shadowBlur', 0, 60)}{num('Offset X', 'shadowX', -40, 40)}{num('Offset Y', 'shadowY', -40, 40)}</>}
      {toggle('Glow', 'glow')}
      {s.glow && <>{color('Glow colour', 'glowColor')}{num('Glow size', 'glowBlur', 0, 80)}</>}
      {num('Text blur', 'blur', 0, 20, 0.5)}{num('Opacity', 'opacity', 0, 1, 0.05)}
    </Disclosure>
    <Disclosure title="Exact position and box">
      {num('Position X', 'x', 0, 100, 0.5)}{num('Position Y', 'y', 0, 100, 0.5)}
      <Select label="Anchor point" value={s.anchor} options={[['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']]} onChange={(anchor) => set({ anchor })} />
      {num('Width %', 'width', 10, 100)}{num('Height % (0 = fit)', 'height', 0, 100)}{num('Padding', 'padding', 0, 80)}{num('Safe margin %', 'safeMargin', 0, 20)}
    </Disclosure>
    <StyleActions current={s} />
  </>;
}

let styleClipboard: Partial<CaptionStyle> | null = null;
function StyleActions({ current }: { current: CaptionStyle }) {
  const project = useEditor((s) => s.project)!;
  const { selected, time, edit } = useEditor();
  const { saveStyle, notify } = useApp();
  const caption = focusCaption(project, selected, time);
  const targets = selected.length ? selected : caption ? [caption.id] : [];
  const add = (style: CaptionStyle) => edit((d) => ({ styles: [...d.styles, style], captions: d.captions.map((c) => (targets.includes(c.id) ? { ...c, styleId: style.id, styleOverride: undefined } : c)) }));
  return (
    <Disclosure title="Manage style">
      <div className="grid grid-cols-2 gap-1">
        <Button onClick={() => add({ ...current, id: uid('style'), name: `Style ${project.styles.length + 1}` })}>New style</Button>
        <Button onClick={() => add({ ...current, id: uid('style'), name: `${current.name} copy` })}>Duplicate</Button>
        <Button onClick={() => { const { id: _i, name: _n, ...rest } = styleOf(project.styles, caption); styleClipboard = rest; notify('Style copied.'); }}>Copy style</Button>
        <Button onClick={() => { if (!styleClipboard) return notify('Copy a style first.'); edit((d) => ({ captions: d.captions.map((c) => (targets.includes(c.id) ? { ...c, styleOverride: { ...styleClipboard } } : c)) })); }}>Paste style</Button>
        <Button onClick={() => edit((d) => ({
          styles: d.styles.map(s => s.id === current.id ? structuredClone(current) : s),
          captions: d.captions.map(c => ({ ...c, styleId: current.id, styleOverride: undefined })),
        }))}>Apply to all</Button>
        <Button onClick={async () => { const name = await nameStyle(current.name); if (name) { saveStyle({ ...current, id: uid('style'), name }); notify(`Saved “${name}”.`); } }}>Save preset</Button>
      </div>
    </Disclosure>
  );
}

function Motion({ onBrowse }: { onBrowse: () => void }) {
  const project = useEditor((s) => s.project)!;
  const { selected, time, edit, tryOn, audition } = useEditor();
  const { saveAnimation, notify } = useApp();
  const animations = useAnimations(project.motionPresets);
  const caption = focusCaption(project, selected, time);
  if (!caption) return <p className="px-4 text-mute">Add a caption to edit its motion.</p>;
  const style = styleOf(project.styles, caption);
  const a = templateMotion(style, findAnimation(animations, caption.animationId));
  const targets = selected.length ? selected : project.captions.filter((c) => c.animationId === caption.animationId).map((c) => c.id);

  // A selection gets its own editable copy if anyone else uses this motion.
  // Keep it in the undoable document, separate from the global preset library.
  const set = (patch: Partial<AnimationPreset>) => {
    const ids = new Set(targets);
    const shared = project.captions.some(c => (c.animationId === a.id && !ids.has(c.id)) || c.words.some(w => w.animationId === a.id));
    const local = !shared && project.motionPresets?.some(p => p.id === a.id);
    const id = local ? a.id : uid('motion');
    const copy = { ...a, name: local || a.name.endsWith(' (custom)') ? a.name : `${a.name} (custom)`, ...patch, id, builtIn: false };
    edit(d => ({
      motionPresets: [...(d.motionPresets ?? []).filter(p => p.id !== id), copy],
      captions: local && !d.captions.some(c => ids.has(c.id) && c.animationId !== id)
        ? d.captions : d.captions.map(c => ids.has(c.id) ? { ...c, animationId: id } : c),
    }), `motion:${id}:${Object.keys(patch).join()}`);
  };
  const num = (label: string, key: keyof AnimationPreset, min: number, max: number, step: number) => <Slider label={label} value={a[key] as number} min={min} max={max} step={step} onChange={(v) => set({ [key]: v })} />;

  return <>
    <div className="space-y-3 px-4 pt-1 pb-4">
      <Thumb key={a.id} style={style} anim={a} text="Make it move" className="h-24" />
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0"><p className="truncate text-sm font-semibold" data-testid="motion-name">{a.name}</p><p className="text-mute">{selected.length ? `${targets.length} selected` : `${targets.length} caption${targets.length === 1 ? '' : 's'}`}</p></div>
        <Button onClick={onBrowse}>Change</Button>
      </div>
      {num('Duration', 'duration', 0.05, 2, 0.01)}
      {num('Intensity', 'intensity', 0, 2, 0.05)}
      {num('Stagger', 'stagger', 0, 0.3, 0.005)}
      <Select label="Easing" value={a.easing} options={EASINGS.map((e): [typeof e, string] => [e, { linear: 'Linear', easeIn: 'Ease in', easeOut: 'Ease out', easeInOut: 'Ease in-out', back: 'Overshoot', elastic: 'Elastic', bounce: 'Bounce' }[e]])} onChange={(easing) => set({ easing })} />
      <Color label="Accent" value={a.accent} onChange={(accent) => set({ accent })} />
      <Button variant="primary" className="w-full" disabled={!!audition} onClick={() => tryOn('animation', a.id)}>Play on video</Button>
    </div>
    <Disclosure title="Entrance, emphasis, exit">
      <Select label="Entrance" value={a.entrance} options={ENTRANCES} onChange={entrance => {
        const defaults = BUILT_IN_ANIMATIONS.find(p => p.name === entrance) ?? BUILT_IN_ANIMATIONS.find(p => p.entrance === entrance);
        if (!defaults || entrance === 'None') return set({ entrance });
        const { level, timing, stagger, duration, direction, scale, opacity, x, y, easing } = defaults;
        set({ entrance, level, timing, stagger, duration, direction, scale, opacity, x, y, easing });
      }} />
      <Select label="Emphasis" value={a.emphasis} options={EMPHASES} onChange={(emphasis) => set({ emphasis, ...(a.level === 'caption' && emphasis !== 'None' ? { level: 'word' as const } : {}) })} />
      <Select label="Emphasis on" value={a.target ?? 'spoken'} options={[['spoken', 'Spoken word'], ['keyword', 'Keyword']]} onChange={(target) => set({ target })} />
      <Select label="Exit" value={a.exit} options={EXITS} onChange={(exit) => set({ exit })} />
      {a.exit !== 'None' && <div className="flex items-center justify-between"><span className="text-mute">Exit seconds</span><Num label="Exit seconds" value={a.exitDuration} min={0.05} max={2} step={0.01} onChange={(exitDuration) => set({ exitDuration })} /></div>}
    </Disclosure>
    <Disclosure title="Timing">
      <Select label="Animate by" value={a.level} options={[['caption', 'Caption'], ['word', 'Word'], ['character', 'Letter']]} onChange={(level) => set({ level })} />
      <Select label="Start units" value={a.timing} options={[['spoken', 'When spoken'], ['stagger', 'One after another']]} onChange={(timing) => set({ timing })} />
      {num('Delay', 'delay', 0, 2, 0.01)}
    </Disclosure>
    <Disclosure title="Transform">
      <Select label="Direction" value={a.direction} options={['up', 'down', 'left', 'right']} onChange={(direction) => set({ direction })} />
      {num('Start scale', 'scale', 0, 3, 0.05)}{num('Start opacity', 'opacity', 0, 1, 0.05)}
      {num('Offset X', 'x', -300, 300, 1)}{num('Offset Y', 'y', -300, 300, 1)}{num('Rotation', 'rotation', -180, 180, 1)}
      <p className="text-mute">Apply to Pop, Fade, Slide, Zoom, Bounce and Flip entrances.</p>
    </Disclosure>
    <Disclosure title="Preset">
      {!a.builtIn && <label className="flex items-center justify-between gap-2 text-mute">Name<input className="text-ink" defaultValue={a.name} key={a.id} onBlur={(e) => e.target.value.trim() && set({ name: e.target.value.trim() })} /></label>}
      <Button className="w-full" onClick={() => { saveAnimation({ ...a, id: uid('anim'), name: `${a.name} copy` }); notify('Saved to your motion library.'); }}>Save as new preset</Button>
    </Disclosure>
  </>;
}
