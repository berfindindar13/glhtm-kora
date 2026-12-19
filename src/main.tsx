import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import {
  initPwaInstallListeners,
  markOfflineReady,
} from './features/offline/pwaInstall';
import './i18n';
import './index.css';

initPwaInstallListeners();

registerSW({
  immediate: true,
  onOfflineReady() {
    markOfflineReady();
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
