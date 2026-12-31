import { useEffect, useState } from 'react';
import { useApp } from './store/app';
import { useEditor } from './store/editor';
import { Dashboard } from './pages/Dashboard';
import { Setup } from './pages/Setup';
import { Editor } from './pages/Editor';
import { Export } from './pages/Export';
import { Settings } from './pages/Settings';
import { Loading } from './components/Activity';
import './studio.css';
import './workspace.css';

function useRoute() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  const [, page = '', id = ''] = hash.split('/');
  return { page, id };
}

const PROJECT_PAGES = { setup: Setup, editor: Editor, export: Export };

export default function App() {
  const { page, id } = useRoute();
  const { ready, toast, init } = useApp();
  const openId = useEditor((s) => s.project?.id);
  const [failed, setFailed] = useState<string | null>(null);
  const Page = PROJECT_PAGES[page as keyof typeof PROJECT_PAGES] as (() => React.JSX.Element) | undefined;

  useEffect(() => { init().catch(() => setFailed('storage')); }, [init]);
  useEffect(() => {
    if (!ready) return;
    if (Page && id) void useEditor.getState().load(id).then((ok) => !ok && setFailed(id));
    else void useEditor.getState().close();
  }, [ready, Page, id]);

  // Leave the static startup screen visible until the first view or an error can render.
  if (!ready && !failed) return null;

  let view;
  if (failed === 'storage') view = <p className="p-8">This browser is blocking local storage. Open the app in a normal (not private) window of Chrome or Edge.</p>;
  else if (Page && failed === id) view = <p className="p-8">That project no longer exists. <a className="text-pick underline" href="#/">Back to projects</a></p>;
  else if (Page) view = openId === id ? <Page key={id} /> : <Loading>Opening project</Loading>;
  else if (page === 'settings') view = <Settings />;
  else view = <Dashboard />;

  return (
    <>
      {view}
      {toast && <div role="status" className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-md border border-line bg-raised px-4 py-2">{toast}</div>}
    </>
  );
}
