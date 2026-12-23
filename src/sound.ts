import { useSyncExternalStore } from 'react';

// A card is heard only while the mouse is on it, unless the visitor turns sound off. One setting for the whole site.
// The name is new since 24 December 2026, so everyone starts with sound on under this rule.
export const soundWanted = () => localStorage.getItem('site-hover-sound') !== 'off';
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
    localStorage.setItem('site-hover-sound', on ? 'off' : 'on');
    listeners.forEach(listener => listener());
  }] as const;
}

// The previews that are playing, and the one under the mouse. All others are silent.
let clips: HTMLVideoElement[] = [];
let pointed: HTMLVideoElement | null = null;
function tune() {
  clips.forEach(clip => {
    const heard = clip === pointed && soundWanted() && !hushed;
    if (!heard) clip.muted = true;
    if (clip.muted !== !heard) clip.muted = false;
    if (clip.paused || heard) clip.play().catch(() => {
      // Browsers refuse sound until the visitor has clicked or tapped somewhere. It plays silently until then.
      clip.muted = true;
      clip.play().catch(() => {});
    });
  });
}
export function show(clip: HTMLVideoElement, over: boolean) {
  if (!clips.includes(clip)) clips = [...clips, clip];
  point(clip, over);
}
export function point(clip: HTMLVideoElement, over: boolean) {
  if (over) pointed = clip;
  else if (pointed === clip) pointed = null;
  tune();
}
export function silence(clip: HTMLVideoElement) {
  clips = clips.filter(c => c !== clip);
  clip.muted = true;
  point(clip, false);
}
listeners.add(tune);
// The first click, tap or key anywhere allows sound, so the card under the mouse is heard from then on.
for (const type of ['click', 'keydown']) globalThis.document?.addEventListener(type, () => {
  if (pointed?.muted && soundWanted() && !hushed) tune();
});
