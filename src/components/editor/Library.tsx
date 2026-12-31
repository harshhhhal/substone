/** Left panel: templates, the motion library and media details. */
import { useState, type ReactNode } from 'react';
import type { AnimationLevel, AnimationPreset, CaptionStyle } from '../../types';
import { useEditor, focusCaption, styleOf } from '../../store/editor';
import { useApp, useAnimations, findAnimation } from '../../store/app';
import { CATEGORIES } from '../../lib/animation';
import { TEMPLATES, TEMPLATE_CATEGORIES } from '../../lib/templates';
import { BUILT_IN_STYLES } from '../../lib/styles';
import { withStyle } from '../../lib/apply';
import { uid, shortTime } from '../../lib/util';
import { Thumb } from '../Thumb';
import { Button, IconButton, Segmented } from '../ui';

function Chips({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex shrink-0 flex-wrap gap-1 px-3 pb-2" role="group" aria-label="Category">
      {options.map((o) => <button key={o} type="button" aria-pressed={o === value} onClick={() => onChange(o)} className={`shrink-0 rounded-full px-2.5 py-1 ${o === value ? 'bg-ink text-ground' : 'text-mute hover:bg-raised hover:text-ink'}`}>{o}</button>)}
    </div>
  );
}

function Card({ title, badge, active, testid, onTry, thumb, tools }: { title: string; badge?: string; active: boolean; testid: string; onTry: () => void; thumb: (play: boolean | undefined) => ReactNode; tools?: ReactNode }) {
  // Cards rest while the video plays, so the preview stays smooth.
  const playing = useEditor((s) => s.playing);
  return (
    <div data-testid={testid} className="group card-cv relative">
      <button type="button" aria-label={`Preview ${title}`} onClick={onTry}
        className={`block w-full overflow-hidden rounded-[10px] border p-px ${active ? 'border-ink' : 'border-line hover:border-white/30'}`}>{thumb(playing ? false : undefined)}</button>
      <div className="mt-1 flex items-center justify-between gap-1 px-0.5">
        <span className="truncate" title={title}>{title}</span>
        {badge && <span className="shrink-0 text-[10.5px] text-mute">{badge}</span>}
      </div>
      {tools && <div className="absolute top-1 right-1 flex rounded-md bg-panel/90 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100">{tools}</div>}
    </div>
  );
}

export function TemplateLibrary() {
  const project = useEditor((s) => s.project)!;
  const { selected, time, edit, tryOn, audition } = useEditor();
  const { styles: saved, saveStyle, deleteStyle, notify } = useApp();
  const animations = useAnimations();
  const [cat, setCat] = useState('All');
  const caption = focusCaption(project, selected, time);
  const current = styleOf(project.styles, caption);
  const applyStyle = (s: CaptionStyle) => edit((d) => withStyle(d, s, selected.length ? selected : 'all'));
  const own = project.styles.filter((s) => !TEMPLATES.some((t) => t.id === s.id));
  const mine = [...new Map([...BUILT_IN_STYLES, ...own].map((s) => [s.id, s])).values()];
  const clean = findAnimation(animations, 'clean');

  const styleCard = (s: CaptionStyle, tools?: ReactNode) => (
    <Card key={s.id} testid="style-card" title={s.name} active={s.id === current.id} onTry={() => applyStyle(s)} tools={tools}
      thumb={() => <Thumb style={s} anim={clean} text="Make it yours" play={false} />} />
  );

  return (
    <>
      <Chips options={['All', ...TEMPLATE_CATEGORIES, 'My styles']} value={cat} onChange={setCat} />
      <div className="min-h-0 flex-1 overflow-auto px-3 pb-3">
        {cat !== 'My styles' ? (
          <div className="grid grid-cols-2 gap-2.5">
            {TEMPLATES.filter((t) => cat === 'All' || t.category === cat).map((t) => (
              <Card key={t.id} testid="template-card" title={t.name} active={audition ? audition.id === t.id : current.id === t.id} onTry={() => tryOn('template', t.id)}
                thumb={(play) => <Thumb style={t.style} anim={findAnimation(animations, t.animationId)} text={t.sample} play={play} />} />
            ))}
          </div>
        ) : (
          <>
            <Button className="mb-3 w-full" onClick={() => { const name = prompt('Name this style', `${current.name} copy`)?.trim(); if (name) { saveStyle({ ...current, id: uid('style'), name }); notify(`Saved “${name}”.`); } }}>Save current style</Button>
            <p className="mb-2 text-mute">Click a style to apply it to {selected.length ? 'the selection' : 'all captions'}. Motion stays as it is.</p>
            <div className="grid grid-cols-2 gap-2.5">
              {saved.map((s) => styleCard(s, <IconButton icon="trash" size={13} label={`Delete ${s.name}`} onClick={() => deleteStyle(s.id)} />))}
              {mine.map((s) => styleCard(s))}
            </div>
          </>
        )}
      </div>
    </>
  );
}

const LEVEL: Record<AnimationLevel, string> = { caption: 'Caption', word: 'Word', character: 'Letter' };

export function MotionLibrary() {
  const project = useEditor((s) => s.project)!;
  const { selected, time, tryOn, audition } = useEditor();
  const { saveAnimation, deleteAnimation } = useApp();
  const animations = useAnimations();
  const [cat, setCat] = useState('All');
  const [level, setLevel] = useState<'all' | AnimationLevel>('all');
  const current = focusCaption(project, selected, time)?.animationId;
  const list = animations.filter((a) => (level === 'all' || a.level === level) && (cat === 'All' ? a.category !== 'Basics' || !a.builtIn : cat === 'Yours' ? !a.builtIn : a.builtIn && a.category === cat));
  const styleFor = (a: AnimationPreset): CaptionStyle => ({ ...BUILT_IN_STYLES[0], strokeWidth: 0, fontSize: 92, autoKeyword: a.target === 'keyword' || a.category === 'Kinetic', keyword: a.emphasis === 'Keyword Swell' ? { color: a.accent } : {}, activeColor: '#ffffff' });

  return (
    <>
      <div className="px-3 pb-2"><Segmented label="Animates" value={level} onChange={setLevel} options={[{ id: 'all', text: 'All' }, { id: 'caption', text: 'Caption' }, { id: 'word', text: 'Word' }, { id: 'character', text: 'Letter' }]} /></div>
      <Chips options={['All', ...CATEGORIES, 'Yours']} value={cat} onChange={setCat} />
      <div className="min-h-0 flex-1 overflow-auto px-3 pb-3">
        {!list.length && <p className="text-mute">{cat === 'Yours' ? 'Customise any motion and your version appears here.' : 'Nothing here at this level.'}</p>}
        <div className="grid grid-cols-2 gap-2.5">
          {list.map((a) => (
            <Card key={a.id} testid="anim-card" title={a.name} badge={LEVEL[a.level]} active={audition ? audition.id === a.id : current === a.id} onTry={() => tryOn('animation', a.id)}
              thumb={(play) => <Thumb style={styleFor(a)} anim={a} text="Make it move" play={play} />}
              tools={<>
                <IconButton icon="copy" size={13} label={`Duplicate ${a.name}`} onClick={() => { saveAnimation({ ...a, id: uid('anim'), name: `${a.name} copy` }); setCat('Yours'); }} />
                {!a.builtIn && <IconButton icon="trash" size={13} label={`Delete ${a.name}`} onClick={() => confirm(`Delete “${a.name}”? Captions using it will show no motion.`) && deleteAnimation(a.id)} />}
              </>} />
          ))}
        </div>
      </div>
    </>
  );
}

export function MediaPanel() {
  const project = useEditor((s) => s.project)!;
  const m = project.media;
  const rows: [string, string][] = m ? [
    ['Size', `${(m.size / 1048576).toFixed(1)} MB`], ['Length', shortTime(m.duration)],
    ['Resolution', m.width ? `${m.width} × ${m.height}` : 'Audio only'], ['Frame rate', m.fps ? `${m.fps} fps` : 'Not detected'],
    ['Audio', m.hasAudio === null ? 'Not checked' : m.hasAudio ? 'Found' : 'Not found'],
  ] : [];
  return (
    <div className="min-h-0 flex-1 overflow-auto px-4 pb-4">
      {m ? <><p className="mb-3 truncate font-medium" title={m.name}>{m.name}</p><dl className="space-y-2">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-mute">{k}</dt><dd>{v}</dd></div>)}</dl></> : <p className="text-mute">This project has no media.</p>}
      <Button className="mt-4 w-full" onClick={() => { location.hash = `#/setup/${project.id}`; }}>Replace or transcribe again</Button>
    </div>
  );
}
