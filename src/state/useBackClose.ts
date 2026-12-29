import { useEffect, useRef } from 'react';

// Open layers (screens, sheets), most recent last. Back closes only the top one.
const layers: (() => void)[] = [];
let entries = 0; // history entries of ours, meant to match the number of layers
let rewinding = false;
let scheduled = false;
let listening = false;

function sync() {
  scheduled = false;
  if (rewinding) return; // the popstate of the rewind calls back here
  for (; entries < layers.length; entries++) history.pushState(null, '');
  if (entries > layers.length) {
    // Closed from the interface: take the entry back, or a later "back" would seem dead.
    rewinding = true;
    const extra = entries - layers.length;
    entries = layers.length;
    history.go(-extra);
  }
}

// Deferred, so that a layer replacing another in the same render costs no history move.
function schedule() {
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(sync);
}

function onPop() {
  if (rewinding) {
    rewinding = false;
    sync();
    return;
  }
  if (entries > 0) entries--;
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
    schedule();
    return () => {
      const i = layers.indexOf(layer);
      if (i >= 0) layers.splice(i, 1);
      schedule();
    };
  }, [open]);
}
