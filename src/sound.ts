import { useSyncExternalStore } from 'react';

// Previews have sound unless the visitor turns it off. One setting, shared by every switch on the page.
export const soundWanted = () => localStorage.getItem('site-sound') !== 'off';
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

// While a video page's own video plays, the small previews keep moving but stay silent.
let hushed = false;
export function hush(on: boolean) {
  hushed = on;
  tune();
}

export function useSound() {
  const on = useSyncExternalStore(subscribe, soundWanted);
  return [on, () => {
    localStorage.setItem('site-sound', on ? 'off' : 'on');
    listeners.forEach(listener => listener());
  }] as const;
}

// The previews that are playing. Only the newest one is heard, so two cards never talk at once.
let clips: HTMLVideoElement[] = [];
function tune() {
  clips.forEach((clip, i) => {
    const heard = i === clips.length - 1 && soundWanted() && !hushed;
    if (!heard) clip.muted = true;
    if (clip.muted !== !heard) clip.muted = false;
    if (clip.paused || heard) clip.play().catch(() => {
      // Browsers refuse sound until the visitor has clicked or tapped somewhere. It plays silently until then.
      clip.muted = true;
      clip.play().catch(() => {});
    });
  });
}
export function hear(clip: HTMLVideoElement) {
  clips = [...clips.filter(c => c !== clip), clip];
  tune();
}
export function silence(clip: HTMLVideoElement) {
  clips = clips.filter(c => c !== clip);
  clip.muted = true;
  tune();
}
listeners.add(tune);
// The first click, tap or key anywhere allows sound, so the playing card is heard from then on.
for (const type of ['click', 'keydown']) globalThis.document?.addEventListener(type, () => {
  if (clips.at(-1)?.muted && soundWanted() && !hushed) tune();
});
