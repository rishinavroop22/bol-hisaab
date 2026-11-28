import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(<App />);

if ('serviceWorker' in navigator && location.hostname !== '127.0.0.1') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

// Inter + Noto (Devanagari, Telugu, Kannada), font-display: swap. Added after load so the first paint
// never waits on 250 KB of fonts; system fonts show until then.
const FONTS =
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&family=Noto+Sans+Devanagari:wght@400;600;700;800&family=Noto+Sans+Kannada:wght@400;600;700;800&family=Noto+Sans+Telugu:wght@400;600;700;800&display=swap';
function addFonts() {
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = FONTS;
  document.head.appendChild(l);
}
// Frosted-glass blur is costly to draw: turn it on after the first paint, and never on low-end phones
// or with Save-Data. Without it the glass is a slightly more opaque tint.
function enableEffects() {
  const lowEnd = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  const saveData = navigator.connection && navigator.connection.saveData;
  if (lowEnd || saveData) return;
  const on = () => document.documentElement.classList.add('fx');
  setTimeout(() => (window.requestIdleCallback ? window.requestIdleCallback(on, { timeout: 3000 }) : on()), 1500);
}
function afterLoad() {
  addFonts();
  enableEffects();
}
if (document.readyState === 'complete') afterLoad();
else window.addEventListener('load', afterLoad, { once: true });
