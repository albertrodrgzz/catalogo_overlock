import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';

if (
  import.meta.env.PROD &&
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Silencioso si el navegador bloquea Service Workers
    });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

const preloader = document.getElementById('overlock-preloader');
if (preloader) {
  const removePreloader = () => {
    if (preloader.parentNode) {
      preloader.parentNode.removeChild(preloader);
    }
  };
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reducedMotion) {
    removePreloader();
  } else {
    window.requestAnimationFrame(() => {
      preloader.style.pointerEvents = 'none';
      preloader.style.opacity = '0';
      preloader.addEventListener('transitionend', removePreloader, {
        once: true,
      });
      window.setTimeout(removePreloader, 240);
    });
  }
}
