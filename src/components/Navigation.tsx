import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

// Only traverse adjacent entries belonging to this app. A directly opened
// project can still return to the dashboard without leaving the site.
function directions() {
  const nav = window.navigation;
  const entries = nav?.entries() ?? [];
  const index = nav?.currentEntry?.index ?? -1;
  const local = (i: number) => {
    const value = entries[i]?.url;
    if (!value) return false;
    const url = new URL(value);
    return url.origin === location.origin && url.pathname === location.pathname
      && (!url.hash || /^#\/(?:settings|(?:editor|setup|export)\/[\w-]+)?$/.test(url.hash));
  };
  return { back: local(index - 1), forward: local(index + 1), home: !location.hash || location.hash === '#/' };
}

export function Navigation() {
  const [{ back, forward, home }, set] = useState(directions);
  useEffect(() => {
    const update = () => set(directions());
    window.addEventListener('hashchange', update);
    window.addEventListener('pageshow', update);
    return () => {
      window.removeEventListener('hashchange', update);
      window.removeEventListener('pageshow', update);
    };
  }, []);
  const button = 'grid size-8 place-items-center rounded-lg text-ink transition-colors enabled:hover:bg-hover disabled:!opacity-40';
  return (
    <nav aria-label="Page navigation" className="flex shrink-0 items-center gap-0.5 border-r border-white/10 pr-2">
      <button type="button" aria-label="Go back" title={back ? 'Go back' : 'Back to projects'} className={button}
        disabled={!back && home} onClick={() => { if (back) history.back(); else location.hash = '#/'; }}>
        <ArrowLeft size={18} />
      </button>
      <button type="button" aria-label="Go forward" title="Go forward" className={button}
        disabled={!forward} onClick={() => history.forward()}><ArrowRight size={18} /></button>
    </nav>
  );
}
