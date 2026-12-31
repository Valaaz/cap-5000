import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { onlineGateway } from './data/onlineGateway';
import { offerUpdate } from './state/update';
import { Crash } from './ui/components/Crash';

const updateSW = registerSW({
  immediate: true,
  onNeedRefresh: () => offerUpdate(() => void updateSW(true)),
});

const gateway = onlineGateway(import.meta.env);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Crash>
      <App gateway={gateway} />
    </Crash>
  </StrictMode>,
);
