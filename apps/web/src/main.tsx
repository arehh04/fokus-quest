import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Root from './Root';
// Fredoka (SIL Open Font License): rounded lettering that matches the illustrated scenes. Bundled, so it works offline.
import '@fontsource-variable/fredoka';
import './design/tokens.css';
import './design/base.css';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);

// Offline support on phones. Only in production builds, so the dev server never serves stale files.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      // Offline caching is optional; the game works without it.
    });
  });
}
