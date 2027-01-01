import { ThemeButton } from './ThemeButton';
import { useEffect, useState, type ReactNode } from 'react';
import { backend, type SystemStatus } from '../services/api';
import { Icon } from './ui';
import { Navigation } from './Navigation';
import { ActivityButton, Spinner } from './Activity';

export function useStatus() {
  const [status, setStatus] = useState<SystemStatus | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const check = () => void backend.status().then((s) => {
      if (stopped) return;
      setStatus(s);
      // The backend may still be starting up, so keep looking until it answers.
      if (s.configured && !s.connected) timer = setTimeout(check, 3000);
    });
    check();
    return () => { stopped = true; clearTimeout(timer); };
  }, []);
  return status;
}

export function Shell({ children, dashboard = false }: { children: ReactNode; dashboard?: boolean }) {
  const status = useStatus();
  return (
    <div className="flex h-full flex-col">
      <header className="studio-bar dark-surface flex shrink-0 items-center gap-2 border-b border-white/10 bg-panel px-2 py-3 sm:gap-4 sm:px-5">
        <Navigation />
        <a href="#/" className="brand flex items-center gap-2 whitespace-nowrap text-[15px] font-bold tracking-tight">
          <img src="/logo.svg" alt="" width="32" height="32" />
          <span className="hidden min-[420px]:inline">Substone</span>
        </a>
        <span className="flex-1" />
        {status && <span className="hidden items-center gap-2 text-xs text-[#b7b8c2] sm:flex" title={status.message}>
          <span className={`size-1.5 rounded-full ${status.connected ? 'bg-emerald-400 shadow-[0_0_8px_#34d39988]' : 'bg-mute'}`} />
          {status.connected ? <><span>Connected</span><span className="hidden text-mute lg:inline">{status.gpu || 'CPU'}</span></> : status.configured ? 'Reconnecting…' : 'Demo mode'}
        </span>}
        {!status && <Spinner />}
        <ThemeButton />
        <ActivityButton />
        <a href="#/settings" aria-label="Settings" className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[#cacaD3] hover:bg-hover hover:text-ink"><Icon name="gear" /><span className="hidden sm:inline">Settings</span></a>
      </header>
      <main className="min-h-0 flex-1 overflow-auto"><div className={dashboard ? 'mx-auto max-w-[1280px] px-4 py-5 sm:px-8 sm:py-8' : 'studio-workspace mx-auto max-w-[1180px] px-4 py-6 md:px-8 md:py-9'}>{children}</div></main>
    </div>
  );
}
