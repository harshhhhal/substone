import { Moon, Sun } from 'lucide-react';
import { useSyncExternalStore } from 'react';

const key = 'studio.theme';

function applyTheme(dark: boolean) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

export function restoreTheme() {
  try {
    applyTheme(localStorage.getItem(key) === 'dark');
  } catch {
    applyTheme(false);
  }
}

function subscribe(update: () => void) {
  window.addEventListener('studio-theme', update);
  return () => window.removeEventListener('studio-theme', update);
}

export function useTheme() {
  const dark = useSyncExternalStore(subscribe, () => document.documentElement.dataset.theme === 'dark');
  function setDark(value: boolean) {
    applyTheme(value);
    window.dispatchEvent(new Event('studio-theme'));
    try {
      localStorage.setItem(key, value ? 'dark' : 'light');
    } catch {
      // Keep the current tab usable when browser storage is unavailable.
    }
  }
  return { dark, setDark };
}

export function ThemeButton() {
  const { dark, setDark } = useTheme();
  const label = dark ? 'Switch to light theme' : 'Switch to dark theme';
  return (
    <button type="button" className="theme-button" title={label} aria-label={label} onClick={() => setDark(!dark)}>
      {dark ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
}
