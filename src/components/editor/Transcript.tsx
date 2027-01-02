import { confirmAction } from '../Prompt';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { backend } from '../../services/api';
import { captionScript, convertScript, type Script } from '../../lib/script';
import { useShallow } from 'zustand/react/shallow';
import { shiftSpeech } from '../../lib/captions';
import type { Caption } from '../../types';
import { useEditor, styleOf, focusCaption } from '../../store/editor';
import { useApp } from '../../store/app';
import { applyTiming, captionText, mergeCaptions, moveCaption, regroup, resizeCaption, retext, searchReplace, splitCaption, timeWords } from '../../lib/captions';
import { parseSubtitles } from '../../lib/formats';
import { suggest } from '../../lib/suggestions';
import { clamp, parseTime, round, stamp, uid } from '../../lib/util';
import { Button, IconButton, Num, Segmented, Select } from '../ui';
import { shortTime } from '../../lib/util';

function TimeInput({ value, label, onCommit }: { value: number; label: string; onCommit: (v: number) => void }) {
  const [text, setText] = useState<string | null>(null);
  const commit = () => {
    const v = text === null ? null : parseTime(text);
    if (v !== null) onCommit(v);
    setText(null);
  };
  return <input aria-label={label} className="w-[92px] !border-transparent !bg-transparent !px-1 text-mute focus:!border-line focus:text-ink" value={text ?? stamp(value)} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />;
}

const Row = memo(function Row({ c, index, active, activeWord, picking }: { c: Caption; index: number; active: boolean; activeWord: string; picking: boolean }) {
  const { edit, select, seek, selected, selectedWords } = useEditor(useShallow(
    ({ edit, select, seek, selected, selectedWords }) => ({ edit, select, seek, selected, selectedWords })
  ));
  const [editing, setEditing] = useState<{ word: string | null; text: string } | null>(null);
  const ref = useRef<HTMLLIElement>(null);
  const on = selected.includes(c.id);
  const duration = useEditor(s => s.project!.duration);

  useEffect(() => { if (active) ref.current?.scrollIntoView({ block: 'nearest' }); }, [active]);

  const change = (fn: (caps: Caption[], i: number) => Caption[]) => edit((d) => ({ captions: fn(d.captions, d.captions.findIndex((x) => x.id === c.id)) }));
  const replace = (next: Caption) => change((caps) => caps.map((x) => (x.id === c.id ? next : x)));
  const cancelled = useRef(false);
  const commit = () => {
    if (!editing || cancelled.current) return;
    const { word, text } = editing;
    setEditing(null);
    if (word) {
      const w = c.words.find((x) => x.id === word);
      if (!w || text.trim() === w.text) return;
      const parts = text.trim().split(/\s+/).filter(Boolean);
      if (!parts.length && c.words.length === 1) return;
      const fresh = parts.length > 1 && (w.nativeText || w.customRoman || w.romanOverride) ? [{ ...w, text: parts.join(' ') }] : parts.length > 1 ? timeWords(text, w.start, w.end).map(part => ({ ...part, highlight: w.highlight, animationId: w.animationId })) : parts.length ? [{ ...w, text: parts[0] }] : [];
      replace({ ...c, edited: true, words: c.words.flatMap((x) => (x.id === word ? fresh : [x])) });
    } else if (text.trim()) replace(retext(c, text));
  };
  const keys = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commit(); }
    if (e.key === 'Escape') { cancelled.current = true; setEditing(null); }
  };
  const open = (word: string | null, text: string) => { cancelled.current = false; setEditing({ word, text }); };

  const splitAt = c.words.findIndex((w) => selectedWords.includes(w.id));
  const addAfter = () => change((caps, i) => {
    const next = caps[i + 1];
    const start = c.end;
    const end = Math.min(next?.start ?? duration, duration, start + 1.5);
    if (end - start < 0.2) { useApp.getState().notify('There is no gap after this caption. Shorten it first, then add one.'); return caps; }
    const fresh: Caption = { id: uid('cap'), start, end, styleId: c.styleId, animationId: c.animationId, words: timeWords('New caption', start, end), edited: true };
    return [...caps.slice(0, i + 1), fresh, ...caps.slice(i + 1)];
  });

  return (
    <li ref={ref} data-testid="row" className={`cv group relative rounded-lg px-3 py-2 ${on ? 'bg-raised' : active ? 'bg-raised/50' : 'hover:bg-raised/30'}`} onClick={(e) => { if (!(e.target as HTMLElement).closest('button, input, textarea, label')) { select([c.id]); seek(c.start + Math.min(0.8, (c.end - c.start) * 0.8)); } }}>
      {(active || on) && <span className={`absolute top-3 bottom-3 left-0 w-0.5 rounded ${active ? 'bg-cue' : 'bg-pick'}`} />}
      <div className="flex min-h-6 items-center gap-1 text-[11px] text-mute">
        <input type="checkbox" aria-label={`Select caption ${index + 1}`} checked={on} className={on || picking ? '' : 'w-0 opacity-0 group-hover:w-3.5 group-hover:opacity-100 focus:w-3.5 focus:opacity-100'} onChange={(e) => select(e.target.checked ? [...selected, c.id] : selected.filter((x) => x !== c.id))} />
        {on ? <>
          <TimeInput label="Start time" value={c.start} onCommit={v => change((caps, i) => caps.map(x => x.id === c.id
            ? resizeCaption(c, clamp(v, Math.min(c.start, caps[i - 1]?.end ?? 0), c.end - .1), c.end) : x))} />
          <TimeInput label="End time" value={c.end} onCommit={v => change((caps, i) => caps.map(x => x.id === c.id
            ? resizeCaption(c, c.start, clamp(v, c.start + .1, Math.min(duration, Math.max(c.end, caps[i + 1]?.start ?? duration)))) : x))} />
        </> : <span className="px-1">{shortTime(c.start)}</span>}
        <span className="flex-1" />
        {c.speaker && <span className="text-pick">{c.speaker}</span>}
        {c.edited && <span title="Changed by hand" aria-label="Edited" className="h-1.5 w-1.5 rounded-full bg-pick" />}
      </div>
      {editing && editing.word === null ? (
        <textarea dir="auto" autoFocus aria-label="Caption text" rows={2} className="mt-1 w-full" value={editing.text} onChange={(e) => setEditing({ word: null, text: e.target.value })} onBlur={commit} onKeyDown={keys} />
      ) : (
        <p dir="auto" className="my-1 flex flex-wrap gap-x-0.5 text-[14px] leading-6" onDoubleClick={() => open(null, captionText(c))}>
          {c.words.map((w) => editing?.word === w.id ? (
            <input key={w.id} dir="auto" autoFocus aria-label="Word" className="!py-0" style={{ width: `${Math.max(4, editing.text.length + 2)}ch` }} value={editing.text} onChange={(e) => setEditing({ word: w.id, text: e.target.value })} onBlur={commit} onKeyDown={keys} />
          ) : (
            <button key={w.id} type="button" data-word-btn title={`${stamp(w.start)} to ${stamp(w.end)}. Double-click to edit.`}
              className={`rounded-md px-1 ${selectedWords.includes(w.id) ? 'bg-pick text-ground' : w.id === activeWord ? 'bg-cue text-[#121316]' : w.highlight ? 'text-cue' : 'hover:bg-hover'}`}
              onClick={e => {
                const extend = on && (e.ctrlKey || e.metaKey || e.shiftKey);
                const words = !extend ? [w.id] : selectedWords.includes(w.id) ? selectedWords.filter(x => x !== w.id) : [...selectedWords, w.id];
                select([c.id], words);
                seek(w.start + Math.min(.24, (w.end - w.start) * .9));
              }}
              onDoubleClick={(e) => { e.stopPropagation(); open(w.id, w.text); }}>{w.text}</button>
          ))}
        </p>
      )}
      {on && (
        <div className="flex items-center gap-0.5">
          <IconButton icon="edit" size={14} label="Edit text" onClick={() => open(null, captionText(c))} />
          <IconButton icon="split" size={14} label={splitAt < 1 ? 'Split: select a later word first' : 'Split before selected word'} disabled={splitAt < 1} onClick={() => change((caps, i) => [...caps.slice(0, i), ...splitCaption(c, splitAt), ...caps.slice(i + 1)])} />
          <IconButton icon="merge" size={14} label="Merge with next" onClick={() => change((caps, i) => (caps[i + 1] ? [...caps.slice(0, i), mergeCaptions(c, caps[i + 1]), ...caps.slice(i + 2)] : caps))} />
          <IconButton icon="plus" size={14} label="Add caption after" onClick={addAfter} />
          <span className="flex-1" />
          <IconButton icon="trash" size={14} label="Delete caption" className="hover:!text-bad" onClick={() => { change((caps) => caps.filter((x) => x.id !== c.id)); select([]); }} />
        </div>
      )}
      {on && splitAt >= 0 && c.words[splitAt] && (
        <div className="mt-1 flex flex-wrap items-center gap-2 text-mute">
          <span>“{c.words[splitAt].text}”</span>
          {(['start', 'end'] as const).map((k) => (
            <TimeInput key={k} label={`Word ${k} time`} value={c.words[splitAt][k]} onCommit={(v) => replace({ ...c, edited: true, words: c.words.map((w, j) => {
              if (j !== splitAt) return w;
              const lo = k === 'start' ? c.words[j - 1]?.end ?? c.start : w.start + .001;
              const hi = k === 'end' ? c.words[j + 1]?.start ?? c.end : w.end - .001;
              return hi < lo ? w : { ...w, [k]: round(clamp(v, lo, hi)) };
            }) })} />
          ))}
          <label className="flex items-center gap-1"><input type="checkbox" checked={!!c.words[splitAt].highlight} onChange={(e) => replace({ ...c, words: c.words.map((w) => (selectedWords.includes(w.id) ? { ...w, highlight: e.target.checked } : w)) })} />Keyword</label>
        </div>
      )}
    </li>
  );
});

export function Transcript() {
  const project = useEditor((s) => s.project)!;
  const { time, edit, select, selected } = useEditor();
  const [tool, setTool] = useState<'' | 'find' | 'group' | 'assist' | 'batch'>('');
  const [find, setFind] = useState('');
  const [repl, setRepl] = useState('');
  const [matchCase, setMatchCase] = useState(false);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [shift, setShift] = useState(0.1);
  const file = useRef<HTMLInputElement>(null);
  const notify = useApp((s) => s.notify);
  const { grouping: g, captions } = project;
  const script = useMemo(() => captionScript(captions), [captions]);
  const [converting, setConverting] = useState(false);
  const changeScript = async (next: Script) => {
    if (next === script || converting) return;
    setConverting(true);
    try {
      const converted = await convertScript(captions, next, project.detectedLanguage ?? project.transcription.language, backend.romanize);
      if (useEditor.getState().project?.captions !== captions) return notify('Captions changed. Switch scripts again.');
      edit(() => ({ captions: converted }));
    } catch (e) { notify((e as Error).message); }
    finally { setConverting(false); }
  };
  const nudge = (seconds: number) => {
    const shifted = shiftSpeech(captions, seconds, project.duration);
    if (!shifted) return notify('That shift would move a word or caption outside the media.');
    edit(() => ({ captions: shifted }));
  };

  const activeCap = captions.find((c) => time >= c.start && time < c.end);
  const activeWord = activeCap?.words.find((w) => time >= w.start && time < w.end)?.id ?? '';
  const matches = find ? searchReplace(captions, find, find, matchCase).count : 0;
  const suggestions = tool === 'assist' ? suggest(captions, g.maxChars).filter((s) => !dismissed.includes(s.id)) : [];
  const setG = (patch: Partial<typeof g>) => edit((d) => ({ grouping: { ...d.grouping, ...patch } }), 'grouping');

  const importFile = async (f: File) => {
    const style = styleOf(project.styles, focusCaption(project, selected, time)).id;
    const parsed = parseSubtitles(await f.text(), style, 'word_pop');
    if (!parsed.length) return notify(`No captions found in ${f.name}. Choose an SRT or VTT file.`);
    if (captions.length && !await confirmAction('Replace captions?', `Replace ${captions.length} captions with ${parsed.length} from ${f.name}? You can undo this.`, 'Replace')) return;
    edit(() => ({ captions: parsed }));
    useEditor.getState().patch({ detectedLanguage: undefined, transcriptSource: 'imported', duration: project.media ? project.duration : Math.max(project.duration, parsed[parsed.length - 1].end + 1) });
  };

  const addFirst = () => {
    const start = time;
    const next = captions.find((c) => c.start >= start);
    if (captions.some((c) => start >= c.start && start < c.end)) return notify('A caption is already on screen here. Move the playhead to a gap.');
    const end = Math.min(start + 1.5, next?.start ?? project.duration);
    if (end - start < 0.2) return notify('This gap is too short for a caption.');
    const id = uid('cap');
    edit((d) => ({ captions: [...d.captions, { id, start, end, styleId: d.styles[0].id, animationId: 'word_pop', words: timeWords('New caption', start, end), edited: true }].sort((a, b) => a.start - b.start) }));
    select([id]);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-0.5 px-2 pb-2">
        {([['find', 'Search and replace', 'replace'], ['group', 'Grouping', 'group'], ['batch', 'Batch edit', 'batch'], ['assist', 'Suggestions', 'sparkles']] as const).map(([id, label, icon]) => (
          <IconButton key={id} icon={icon} label={label} aria-pressed={tool === id} onClick={() => setTool(tool === id ? '' : id)} />
        ))}
        <span className="flex-1" />
        <IconButton icon="plus" label="Add caption at playhead" onClick={addFirst} />
        <IconButton icon="upload" label="Import SRT or VTT" onClick={() => file.current!.click()} />
        <input ref={file} type="file" accept=".srt,.vtt" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void importFile(f); e.target.value = ''; }} />
      </div>
      {project.transcriptSource === 'sample' && <p className="mx-3 mb-2 rounded-lg bg-cue/10 px-2.5 py-1.5 text-cue" title="Edit it, or import an SRT or VTT file.">Sample text, not from your audio</p>}

      {script && (
        <div className="mx-3 mb-2">
          <Segmented label="Caption script" value={script}
            options={[{ id: 'original', text: 'Native Script' }, { id: 'latin', text: 'Romanized Script' }]}
            onChange={changeScript} />
          <p className="mt-1 text-center text-[11px] text-mute">{converting ? 'Romanizing locally…' : 'Changes the script for preview and export.'}</p>
        </div>
      )}

      {tool === 'find' && (
        <div className="space-y-2 border-y border-line p-3">
          <input aria-label="Find" placeholder="Find" className="w-full" value={find} onChange={(e) => setFind(e.target.value)} />
          <input aria-label="Replace with" placeholder="Replace with" className="w-full" value={repl} onChange={(e) => setRepl(e.target.value)} />
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-1 text-mute"><input type="checkbox" checked={matchCase} onChange={(e) => setMatchCase(e.target.checked)} />Match case</label>
            <span className="text-mute">{matches} found</span>
            <Button disabled={!matches} onClick={() => { const r = searchReplace(captions, find, repl, matchCase); edit(() => ({ captions: r.captions })); notify(`Replaced ${r.count}.`); }}>Replace all</Button>
          </div>
        </div>
      )}

      {tool === 'group' && (
        <div className="space-y-1.5 border-b border-line p-3">
          <Select label="Group by" value={g.mode === 'sentence' ? 'sentence' : g.wordsPerCaption <= 3 ? String(g.wordsPerCaption) : 'custom'}
            options={[['1', 'Single word'], ['2', 'Two words'], ['3', 'Three words'], ['custom', 'Custom word count'], ['sentence', 'Sentence']]}
            onChange={(v) => setG(v === 'sentence' ? { mode: 'sentence' } : { mode: 'words', wordsPerCaption: v === 'custom' ? 5 : Number(v) })} />
          {([['wordsPerCaption', 'Words per caption', 1, 20, 1, g.mode === 'words'], ['maxWords', 'Maximum words', 1, 30, 1, g.mode === 'sentence'], ['maxChars', 'Characters per line', 8, 80, 1, true], ['minDuration', 'Minimum seconds', 0.1, 5, 0.1, true], ['maxDuration', 'Maximum seconds', 0.5, 20, 0.5, true], ['gap', 'Gap seconds', 0, 1, 0.01, true]] as const)
            .filter((x) => x[5]).map(([key, label, min, max, step]) => (
              <label key={key} className="flex items-center justify-between text-mute">{label}<Num label={label} value={g[key]} min={min} max={max} step={step} onChange={(v) => setG({ [key]: v })} /></label>
            ))}
          <p className="text-mute">Regrouping moves words between captions. It never changes their text. Per-caption style overrides are reset.</p>
          <div className="flex gap-2">
            <Button variant="primary" onClick={() => { edit((d) => ({ captions: regroup(d.captions, d.grouping, project.duration) })); select([]); }}>Regroup captions</Button>
            <Button onClick={() => edit((d) => ({ captions: applyTiming(d.captions, d.grouping, project.duration) }))}>Apply timing only</Button>
          </div>
        </div>
      )}

      {tool === 'batch' && (
        <div className="space-y-2 border-b border-line p-3">
          <div className="flex items-center gap-2">
            <span className="text-mute">{selected.length} selected</span>
            <Button variant="quiet" onClick={() => select(captions.map((c) => c.id))}>Select all</Button>
            <Button variant="quiet" onClick={() => select([])}>Clear</Button>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-mute">Sync all</span>
            <Button disabled={!captions.length} onClick={() => nudge(-0.05)}>50 ms earlier</Button>
            <Button disabled={!captions.length} onClick={() => nudge(0.05)}>50 ms later</Button>
          </div>
          <div className="flex items-center gap-2"><span className="text-mute">Shift by seconds</span><Num label="Shift by seconds" value={shift} min={-60} max={60} step={0.01} onChange={setShift} />
            <Button disabled={!selected.length} onClick={() => {
              const targets = new Set(selected);
              if (captions.some(c => targets.has(c.id) && (c.start + shift < 0 || c.end + shift > project.duration)))
                return notify('That shift would move a caption outside the media.');
              edit(d => ({ captions: d.captions.map(c => targets.has(c.id) ? { ...moveCaption(c, c.start + shift), edited: true } : c).sort((a, b) => a.start - b.start) }));
            }}>Shift</Button>
          </div>
          <div className="flex gap-2">
            <Button disabled={selected.length < 2} title="Merges the selected captions that are next to each other" onClick={() => { edit((d) => ({ captions: d.captions.reduce<Caption[]>((out, c) => { const last = out[out.length - 1]; if (last && selected.includes(c.id) && selected.includes(last.id)) out[out.length - 1] = mergeCaptions(last, c); else out.push(c); return out; }, []) })); select([]); }}>Merge</Button>
            <Button variant="danger" disabled={!selected.length} onClick={() => { edit((d) => ({ captions: d.captions.filter((c) => !selected.includes(c.id)) })); select([]); }}>Delete selected</Button>
          </div>
        </div>
      )}

      {tool === 'assist' && (
        <div className="max-h-[45%] shrink-0 space-y-2 overflow-auto border-b border-line p-2">
          <p className="text-mute">Simple text rules, run in your browser. Nothing changes until you accept it.</p>
          {!suggestions.length && <p>No suggestions.</p>}
          {suggestions.map((s) => (
            <div key={s.id} data-testid="suggestion" className="rounded border border-line p-2">
              <div className="flex justify-between"><strong>{s.kind}</strong>{s.manual && <span className="text-cue">You edited this caption</span>}</div>
              <p className="text-mute">{s.before}</p>
              <p>{s.after}</p>
              <div className="mt-1 flex gap-1">
                <Button onClick={() => edit((d) => ({ captions: d.captions.flatMap((c) => (c.id === s.captionId ? s.apply(c) : [c])) }))}>Accept</Button>
                <Button variant="quiet" onClick={() => setDismissed([...dismissed, s.id])}>Dismiss</Button>
                <Button variant="quiet" onClick={() => { select([s.captionId]); useEditor.getState().seek(captions.find((c) => c.id === s.captionId)!.start + 0.001); }}>Show</Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {captions.length ? (
        <ul className="min-h-0 flex-1 space-y-0.5 overflow-auto px-2 pb-3">{captions.map((c, i) => <Row key={c.id} picking={tool === 'batch'} c={c} index={i} active={c.id === activeCap?.id} activeWord={c.id === activeCap?.id ? activeWord : ''} />)}</ul>
      ) : (
        <div className="space-y-3 p-4">
          <p className="text-mute">No captions yet.</p>
          <Button variant="primary" onClick={addFirst}>Add caption at playhead</Button>
          <Button onClick={() => file.current!.click()}>Import SRT or VTT</Button>
          <p><a className="text-pick underline" href={`#/setup/${project.id}`}>Set up transcription</a></p>
        </div>
      )}
    </div>
  );
}
