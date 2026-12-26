import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import ErrorBoundary from './components/ErrorBoundary.tsx';
import { isDesktopOrChromebook } from './game/orientation.ts';
import './index.css';

if (isDesktopOrChromebook()) {
  document.documentElement.classList.add('desktop-os');
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
