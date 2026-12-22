import { useSyncExternalStore } from 'react';

// Previews have sound unless the visitor turns it off. One setting, shared by every switch on the page.
export const soundWanted = () => localStorage.getItem('site-sound') !== 'off';
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function useSound() {
  const on = useSyncExternalStore(subscribe, soundWanted);
  return [on, () => {
    localStorage.setItem('site-sound', on ? 'off' : 'on');
    listeners.forEach(listener => listener());
  }] as const;
}
