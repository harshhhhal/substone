import { useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react';
import { AlignCenter, AlignLeft, AlignRight, ArrowDownToLine, ArrowUpToLine, ChevronDown, ChevronLeft, ChevronRight, Captions, Clapperboard, Copy, FoldVertical, LayoutTemplate, ListChecks, Maximize, Merge, PanelLeftClose, PanelRightClose, PanelRightOpen, Pause, Play, Plus, Redo2, Replace, Save, Settings, ShieldCheck, Sparkles, Split, Star, Trash2, Type, Undo2, Upload, Volume2, VolumeX, Wand2, X, Rows3, Film, Check, Pencil, MoreHorizontal, type LucideIcon } from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  play: Play, pause: Pause, back: ChevronLeft, next: ChevronRight, undo: Undo2, redo: Redo2, full: Maximize, plus: Plus, trash: Trash2, split: Split, merge: Merge,
  star: Star, gear: Settings, copy: Copy, close: X, upload: Upload, down: ChevronDown, captions: Captions, templates: LayoutTemplate, motion: Wand2, media: Clapperboard,
  replace: Replace, group: Rows3, batch: ListChecks, sparkles: Sparkles, save: Save, safe: ShieldCheck, sound: Volume2, muted: VolumeX, film: Film, check: Check, edit: Pencil, more: MoreHorizontal,
  left: AlignLeft, center: AlignCenter, right: AlignRight, top: ArrowUpToLine, middle: FoldVertical, bottom: ArrowDownToLine, type: Type,
  closeLeft: PanelLeftClose, closeRight: PanelRightClose, openRight: PanelRightOpen,
};
export const Icon = ({ name, size = 16, filled }: { name: string; size?: number; filled?: boolean }) => {
  const C = ICONS[name];
  return <C size={size} strokeWidth={1.75} fill={filled || name === 'play' || name === 'pause' ? 'currentColor' : 'none'} aria-hidden />;
};

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'quiet' | 'plain' | 'danger' };
export function Button({ variant = 'plain', className = '', ...p }: BtnProps) {
  const v = {
    primary: 'bg-cue text-[#121316] font-semibold hover:brightness-105',
    plain: 'bg-raised hover:bg-hover',
    quiet: 'text-mute hover:text-ink hover:bg-raised aria-pressed:bg-raised aria-pressed:text-ink',
    danger: 'text-bad hover:bg-bad/10',
  }[variant];
  return <button type="button" className={`studio-button inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 whitespace-nowrap transition-colors ${v} ${className}`} {...p} />;
}
export const IconButton = ({ label, icon, filled, size, className = '', ...p }: BtnProps & { label: string; icon: string; filled?: boolean; size?: number }) => (
  <Button variant="quiet" aria-label={label} title={label} {...p} className={`!px-1.5 ${className}`}><Icon name={icon} filled={filled} size={size} /></Button>
);

export const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="flex min-h-8 items-center justify-between gap-3"><span className="shrink-0 text-mute">{label}</span><span className="flex min-w-0 flex-1 items-center justify-end gap-2">{children}</span></label>
);

export function Num({ value, onChange, min, max, step = 1, label, className = 'w-14' }: { value: number; onChange: (v: number) => void; min: number; max: number; step?: number; label: string; className?: string }) {
  const [text, setText] = useState<string | null>(null);
  const commit = () => {
    if (text !== null && text.trim() && Number.isFinite(Number(text))) {
      const snapped = min + Math.round((Number(text) - min) / step) * step;
      onChange(+Math.min(max, Math.max(min, snapped)).toFixed(4));
    }
    setText(null);
  };
  return <input aria-label={label} className={`${className} !bg-transparent !px-1 text-right`} inputMode="decimal" value={text ?? +value.toFixed(3)} onChange={(e) => setText(e.target.value)} onBlur={commit}
    onKeyDown={(e) => {
      if (e.key === 'Enter') e.currentTarget.blur();
      if (e.key === 'Escape') setText(null);
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        const base = text?.trim() && Number.isFinite(Number(text)) ? Number(text) : value;
        setText(null);
        const next = min + (Math.round((base - min) / step) + (e.key === 'ArrowUp' ? 1 : -1)) * step;
        onChange(+Math.min(max, Math.max(min, next)).toFixed(4));
      }
    }} />;
}

export const Slider = ({ label, value, onChange, min, max, step = 1 }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number }) => (
  <div>
    <div className="flex items-center justify-between"><span className="text-mute">{label}</span><Num label={label} value={value} onChange={onChange} min={min} max={max} step={step} /></div>
    <input type="range" aria-label={`${label} slider`} className="block w-full" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
  </div>
);

export const Select = <T extends string | number>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: (T | [T, string])[] }) => (
  <Field label={label}>
    <select className="w-full max-w-44" value={value} onChange={(e) => onChange((typeof value === 'number' ? Number(e.target.value) : e.target.value) as T)}>
      {options.map((o) => { const [v, t] = Array.isArray(o) ? o : [o, String(o)]; return <option key={v} value={v}>{t}</option>; })}
    </select>
  </Field>
);

/** A small row of mutually exclusive choices. */
export function Segmented<T extends string>({ label, value, onChange, options, className = '' }: { label: string; value: T; onChange: (v: T) => void; options: { id: T; text?: string; icon?: string; title?: string }[]; className?: string }) {
  return (
    <div role="group" aria-label={label}
      style={{ '--items': options.length, '--index': options.findIndex(o => o.id === value) } as CSSProperties}
      className={`segmented flex rounded-lg bg-ground p-0.5 ${className}`}>
      {options.map((o) => (
        <button key={o.id} type="button" title={o.title ?? o.text} aria-label={o.title ?? o.text} aria-pressed={value === o.id} onClick={() => onChange(o.id)}
          className={`flex flex-1 items-center justify-center rounded-md px-2 py-1 whitespace-nowrap ${value === o.id ? 'text-ink' : 'text-mute hover:text-ink'}`}>
          {o.icon ? <Icon name={o.icon} size={14} /> : o.text}
        </button>
      ))}
    </div>
  );
}

export const Toggle = ({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) => (
  <Field label={label}><input type="checkbox" role="switch" checked={value} onChange={(e) => onChange(e.target.checked)}
    className="relative !h-4 !w-7 cursor-pointer appearance-none rounded-full !border-0 !bg-hover !p-0 transition-colors after:absolute after:top-0.5 after:left-0.5 after:h-3 after:w-3 after:rounded-full after:bg-ink after:transition-transform checked:!bg-cue checked:after:translate-x-3 checked:after:bg-[#121316]" /></Field>
);

export const Color = ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) => (
  <Field label={label}><input type="color" aria-label={label} value={value.slice(0, 7)} onChange={(e) => onChange(e.target.value)} /></Field>
);
export const Swatch = ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) => (
  <label className="flex flex-col items-center gap-1 text-[11px] text-mute"><input type="color" aria-label={`${label} colour`} value={value.slice(0, 7)} onChange={(e) => onChange(e.target.value)} />{label}</label>
);

/** Progressive disclosure: closed until asked for. */
export function Disclosure({ title, children, open = false }: { title: string; children: ReactNode; open?: boolean }) {
  const [on, setOn] = useState(open);
  return (
    <section className="border-t border-line">
      <button type="button" aria-expanded={on} onClick={() => setOn(!on)} className="flex w-full items-center justify-between px-4 py-2.5 text-left hover:bg-raised/50">
        <span className={on ? 'font-medium' : 'text-mute'}>{title}</span><span className={`text-mute transition-transform ${on ? '' : '-rotate-90'}`}><Icon name="down" size={14} /></span>
      </button>
      {on && <div className="disclosure-content space-y-2 px-4 pb-4">{children}</div>}
    </section>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title} className="m-auto w-[min(420px,92vw)] rounded-xl border border-line bg-panel p-0 text-ink backdrop:bg-black/70">
      <div className="flex items-center justify-between px-5 pt-4"><h2 className="text-sm font-semibold">{title}</h2><IconButton icon="close" label="Close" onClick={onClose} /></div>
      <div className="space-y-4 p-5">{children}</div>
    </dialog>
  );
}
