import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';

import '@fontsource/poppins/300.css';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';

/* Core CSS required for Ionic components to work properly */
import '@ionic/react/css/core.css';
import '@ionic/react/css/normalize.css';
import '@ionic/react/css/structure.css';
import '@ionic/react/css/typography.css';
import '@ionic/react/css/padding.css';
import '@ionic/react/css/float-elements.css';
import '@ionic/react/css/text-alignment.css';
import '@ionic/react/css/text-transformation.css';
import '@ionic/react/css/flex-utils.css';
import '@ionic/react/css/display.css';

/* Theme variables & Patriot + Tirta Kahuripan styles */
import './theme/variables.css';
import './theme/global.css';

import { App } from './App';
import { initPwaListeners, usePwaStore } from './stores/pwaStore';

initPwaListeners();

const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    usePwaStore.getState().setNeedRefresh(() => updateSW(true));
  },
  onOfflineReady() {
    usePwaStore.getState().setOfflineReady(true);
  },
  onRegisterError(err) {
    console.warn('[PWA] Gagal mendaftarkan Service Worker:', err);
  },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
