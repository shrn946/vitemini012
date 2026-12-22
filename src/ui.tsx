import { useEffect, useState } from 'react';
import { Clapperboard, Film } from 'lucide-react';
import type { Clip } from './match';
export function Brand() {
  return <div className="brand">
    <span><Clapperboard size={22} /></span>
    <div>MiniGiggles<small>Video Manager</small>
    </div>
  </div>;
}
export function usePref<T>(key: string, initial: T) {
  const [value, set] = useState<T>(() => JSON.parse(localStorage.getItem(key) || 'null') ?? initial);
  useEffect(() => localStorage.setItem(key, JSON.stringify(value)), [key, value]);
  return [value, set] as const;
}
export function Thumb({
  v
}: {
  v: Clip;
}) {
  return v.thumb ? <img loading="lazy" referrerPolicy="no-referrer" className="thumb" src={v.thumb} alt="" /> : <span className="thumb"><Film /></span>;
}
export const fmt = (v?: number) => v == null ? '—' : v.toLocaleString('en', {
  maximumFractionDigits: 1
});
export const date = (d?: string) => d ? new Date(d).toLocaleDateString('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric'
}) : '—';
export const title = (v: Clip) => v.name || v.title || v.description?.slice(0, 70) || v.id;
export function day(d: string, zone: string) {
  return new Date(d).toLocaleDateString('sv-SE', {
    timeZone: zone
  });
}
export function hour(d: string, zone: string) {
  return new Date(d).toLocaleTimeString('en-GB', {
    timeZone: zone,
    hour: '2-digit',
    minute: '2-digit'
  }).slice(0, 2);
}
export function sum(v: Clip[], key: string) {
  const nums = v.map(p => p[key]).filter(Number.isFinite);
  return nums.length ? nums.reduce((a, b) => a + b, 0) : undefined;
}
export type Run = (fn: () => Promise<unknown>, msg?: string) => void;
