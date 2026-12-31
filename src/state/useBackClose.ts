import { useEffect, useRef } from 'react';

// Open layers (screens, sheets), the top one last. Back closes only that one.
type Layer = { close: () => void; level: number };
const layers: Layer[] = [];
let entries = 0; // history entries of ours, meant to match the number of layers
let rewinding = false;
let scheduled = false;
let listening = false;

function listen() {
  if (listening) return;
  window.addEventListener('popstate', onPop);
  listening = true;
}

function rewind(steps: number) {
  rewinding = true;
  history.go(-steps);
}

function sync() {
  scheduled = false;
  if (rewinding) return; // the popstate of the rewind calls back here
  // Each entry says how deep it is, to tell "back" from "forward".
  while (entries < layers.length) history.pushState({ depth: ++entries }, '');
  if (entries > layers.length) {
    // Closed from the interface: take the entry back, or a later "back" would seem dead.
    const extra = entries - layers.length;
    entries = layers.length;
    rewind(extra);
  }
}

// Deferred, so that a layer replacing another in the same render costs no history move.
function schedule() {
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(sync);
}

function onPop(event: PopStateEvent) {
  if (rewinding) {
    rewinding = false;
    sync();
    return;
  }
  const depth: number = event.state?.depth ?? Math.max(entries - 1, 0);
  if (depth > layers.length) {
    // "Forward", to something that was closed: there is nothing to reopen.
    entries = layers.length;
    rewind(depth - layers.length);
    return;
  }
  entries = depth;
  if (depth < layers.length) layers.pop()?.close();
}

// A reload keeps the history but not the layers: "back" would seem dead.
const leftover: number = history.state?.depth ?? 0;
if (leftover > 0) {
  listen();
  rewind(leftover);
}

/**
 * Lets the Android back button close this layer instead of leaving the app. A higher `level` is
 * closed first: a panel can appear together with its screen, whose layer is registered after it.
 */
export function useBackClose(open: boolean, close: () => void, level = 9) {
  const latest = useRef(close);
  latest.current = close;

  useEffect(() => {
    if (!open) return;
    listen();
    const layer = { close: () => latest.current(), level };
    const above = layers.findIndex((other) => other.level > level);
    layers.splice(above < 0 ? layers.length : above, 0, layer);
    schedule();
    return () => {
      const i = layers.indexOf(layer);
      if (i >= 0) layers.splice(i, 1);
      schedule();
    };
  }, [open, level]);
}
