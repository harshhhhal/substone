import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, House } from 'lucide-react';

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
    window.navigation?.addEventListener('currententrychange', update);
    return () => {
      window.removeEventListener('hashchange', update);
      window.removeEventListener('pageshow', update);
      window.navigation?.removeEventListener('currententrychange', update);
    };
  }, []);
  const button = 'grid size-8 place-items-center rounded-lg text-ink transition-colors enabled:hover:bg-hover disabled:!opacity-40';
  return (
    <nav aria-label="Page navigation" className="flex shrink-0 items-center gap-0.5 border-r border-white/10 pr-2">
      <button type="button" aria-label="Go back" title="Go back" className={button}
        disabled={!back} onClick={() => history.back()}>
        <ArrowLeft size={18} />
      </button>
      <button type="button" aria-label="Go forward" title="Go forward" className={button}
        disabled={!forward} onClick={() => history.forward()}><ArrowRight size={18} /></button>
      <a href="#/" aria-label="Home" title="Home · All projects" aria-current={home ? 'page' : undefined}
        className="nav-home ml-1 flex h-8 items-center justify-center gap-1.5 rounded-full bg-white/10 px-2 text-xs font-semibold sm:px-3">
        <House size={16} aria-hidden /><span className="hidden sm:inline">Home</span>
      </a>
    </nav>
  );
}
