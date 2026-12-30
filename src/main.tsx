import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { offerUpdate } from './state/update';

const updateSW = registerSW({
  immediate: true,
  onNeedRefresh: () => offerUpdate(() => void updateSW(true)),
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
