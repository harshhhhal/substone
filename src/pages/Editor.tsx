import { ThemeButton } from '../components/ThemeButton';
import { useEffect, useState } from 'react';
import { useEditor } from '../store/editor';
import { Stage } from '../components/editor/Stage';
import { Timeline } from '../components/editor/Timeline';
import { Transcript } from '../components/editor/Transcript';
import { MediaPanel, MotionLibrary, TemplateLibrary } from '../components/editor/Library';
import { Inspector } from '../components/editor/Inspector';
import { Button, Icon, IconButton } from '../components/ui';
import { ActivityButton, Spinner } from '../components/Activity';
import { ArrowUpRight, Check, Film } from 'lucide-react';
import { Navigation } from '../components/Navigation';

const TOOLS = [['captions', 'Captions'], ['templates', 'Templates'], ['motion', 'Motion'], ['media', 'Media']] as const;
type Tool = (typeof TOOLS)[number][0];

function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useEditor.getState();
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && key === 's') { e.preventDefault(); (document.activeElement as HTMLElement)?.blur(); void useEditor.getState().save(); return; }
      const t = e.target as HTMLElement;
      if (e.defaultPrevented || e.isComposing || e.altKey || t.closest('.activity, [contenteditable=true], textarea, select, dialog, input:not([type=range])')) return;
      if (e.key === 'Escape' && s.audition) s.endAudition();
      else if (mod && key === 'z') { e.preventDefault(); s.endAudition(); if (e.shiftKey) s.redo(); else s.undo(); }
      else if (mod && key === 'y') { e.preventDefault(); s.endAudition(); s.redo(); }
      else if (t.closest('input[type=range]')) return;
      else if (e.code === 'Space' && !t.closest('button:not([data-word-btn]), a, input:not([type=checkbox])')) { e.preventDefault(); s.setPlaying(!s.playing); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); s.seek(s.time - (e.shiftKey ? 5 : 1)); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); s.seek(s.time + (e.shiftKey ? 5 : 1)); }
      else if (e.key === 'Home') { e.preventDefault(); s.seek(0); }
      else if (e.key === 'End' && s.project) { e.preventDefault(); s.seek(s.project.duration); }
      else if (e.key === 'Delete' && s.selected.length) { s.edit((d) => ({ captions: d.captions.filter((c) => !s.selected.includes(c.id)) })); s.select([]); }
      else if (e.key === 'Escape') s.select([]);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
}

export function Editor() {
  const project = useEditor((s) => s.project)!;
  const { past, future, saveState, recovered, undo, redo, save, restore, discardRecovery, patch, endAudition } = useEditor();
  const [tool, setTool] = useState<Tool | null>('captions');
  const [inspector, setInspector] = useState(() => innerWidth >= 1100);
  useShortcuts();
  // Narrowing the window gives the space back to the video.
  useEffect(() => {
    const narrow = matchMedia('(max-width: 1099px)');
    const on = () => setInspector(!narrow.matches);
    narrow.addEventListener('change', on);
    return () => narrow.removeEventListener('change', on);
  }, []);
  const pick = (t: Tool | null) => { endAudition(); setTool(t); };
  useEffect(() => () => useEditor.getState().endAudition(), []);

  return (
    <div className="studio-editor flex h-full min-w-[760px] flex-col">
      <header className="studio-bar dark-surface flex h-12 shrink-0 items-center gap-2 border-b border-line bg-panel px-3">
        <Navigation />
        <a href="#/" aria-label="All projects" title="All projects" className="project-link flex h-8 items-center gap-1.5 rounded-lg px-2"><img src="/logo.svg" alt="" width="26" height="26" />Projects</a>
        <Film size={15} className="ml-1 text-mute" />
        <input aria-label="Project name" className="w-52 min-w-0 !bg-transparent font-semibold lg:w-64" key={project.id} defaultValue={project.name} onBlur={(e) => { const name = e.target.value.trim(); if (name) patch({ name }); else e.target.value = project.name; }} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
        <span className={`text-[11px] ${saveState === 'error' ? 'text-bad' : 'text-mute'}`} data-testid="save-state">{saveState === 'saving' ? <Spinner size={13} /> : saveState === 'saved' ? <Check size={13} /> : null}{{ saved: 'Saved', unsaved: 'Unsaved', saving: 'Saving…', error: 'Not saved' }[saveState]}</span>
        <span className="flex-1" />
        <IconButton icon="undo" label="Undo (Ctrl+Z)" disabled={!past.length} onClick={() => { endAudition(); undo(); }} />
        <IconButton icon="redo" label="Redo (Ctrl+Y)" disabled={!future.length} onClick={() => { endAudition(); redo(); }} />
        <IconButton icon="save" label="Save (Ctrl+S)" onClick={() => void save()} />
        <ThemeButton />
        <ActivityButton />
        {!inspector && <IconButton icon="openRight" label="Show properties" onClick={() => { if (innerWidth < 1020) pick(null); setInspector(true); }} />}
        <Button variant="primary" className="ml-1 !px-4" onClick={() => { location.hash = `#/export/${project.id}`; }}>Export <ArrowUpRight size={15} /></Button>
      </header>
      {recovered && (
        <div role="alert" className="flex items-center gap-3 border-b border-line bg-cue/10 px-3 py-2">
          <span>This project has newer changes that weren't saved.</span>
          <Button variant="primary" onClick={restore}>Restore them</Button>
          <Button variant="quiet" onClick={discardRecovery}>Discard</Button>
        </div>
      )}
      <div className="editor-body flex min-h-0 flex-1">
        <nav aria-label="Tools" className="flex w-16 shrink-0 flex-col items-center gap-1 border-r border-line bg-panel py-2">
          {TOOLS.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={tool === id} onClick={() => { if (innerWidth < 1020) setInspector(false); pick(tool === id ? null : id); }}
              className={`flex w-14 flex-col items-center gap-1 rounded-lg py-2 text-[10.5px] ${tool === id ? 'bg-raised text-ink' : 'text-mute hover:text-ink'}`}>
              <Icon name={id} size={18} />{label}
            </button>
          ))}
        </nav>
        {tool && (
          <aside key={tool} className="flex w-[320px] shrink-0 flex-col border-r border-line bg-panel max-xl:w-[280px]" aria-label="Library">
            <div className="flex shrink-0 items-center justify-between py-2 pr-2 pl-4"><h2 className="text-sm font-semibold">{TOOLS.find((t) => t[0] === tool)![1]}{tool === 'captions' && <span className="studio-count">{project.captions.length}</span>}</h2><IconButton icon="closeLeft" label="Hide panel" onClick={() => pick(null)} /></div>
            {tool === 'captions' && <Transcript />}
            {tool === 'templates' && <TemplateLibrary />}
            {tool === 'motion' && <MotionLibrary />}
            {tool === 'media' && <MediaPanel />}
          </aside>
        )}
        <main className="flex min-w-0 flex-1 flex-col"><Stage /></main>
        {inspector && <Inspector onBrowseMotion={() => { if (innerWidth < 1020) setInspector(false); pick('motion'); }} onClose={() => setInspector(false)} />}
      </div>
      <Timeline />
    </div>
  );
}
