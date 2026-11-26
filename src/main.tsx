import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';

import '@fontsource/fraunces/600.css';
import '@fontsource/fraunces/700.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/600.css';

import './index.css';
import App from './App.tsx';
import { initPwaListeners } from './pwa/pwaState';

initPwaListeners(({ onOfflineReady, onNeedRefresh }) => {
  try {
    const updateSw = registerSW({
      immediate: true,
      onOfflineReady,
      onNeedRefresh: () => onNeedRefresh(updateSw),
    });
  } catch {
    // Ignore SW registration failure in restricted environments
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
