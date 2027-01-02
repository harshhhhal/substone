import { createRoot } from 'react-dom/client';
import { StrictMode } from 'react';
import './fonts';
import './styles.css';
import { PromptHost } from './components/Prompt';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { restoreTheme } from './components/ThemeButton';

restoreTheme();
createRoot(document.getElementById('root')!).render(<StrictMode><ErrorBoundary><App /><PromptHost /></ErrorBoundary></StrictMode>);
