import { useEffect, useRef } from 'react';

// Open layers (screens, sheets), most recent last. Back closes only the top one.
const layers: (() => void)[] = [];
let listening = false;

function onPop() {
  layers.pop()?.();
}

/** Lets the Android back button close this layer instead of leaving the app. */
export function useBackClose(open: boolean, close: () => void) {
  const latest = useRef(close);
  latest.current = close;

  useEffect(() => {
    if (!open) return;
    if (!listening) {
      window.addEventListener('popstate', onPop);
      listening = true;
    }
    const layer = () => latest.current();
    layers.push(layer);
    history.pushState(null, '');
    return () => {
      // Closed from the interface: the layer is still listed, so drop it.
      // ponytail: its history entry stays, one extra back press does nothing.
      const i = layers.indexOf(layer);
      if (i >= 0) layers.splice(i, 1);
    };
  }, [open]);
}
