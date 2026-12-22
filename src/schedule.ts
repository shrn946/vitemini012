import type { Row } from './data';
import type { Settings } from './match';
export function localTime(d: Date, zone: string) {
  return d.toLocaleString('sv-SE', {
    timeZone: zone
  }).slice(0, 16).replace(' ', 'T');
}
export function toUTC(value: string, zone: string) {
  const wall = Date.parse(value + 'Z');
  let utc = wall;
  for (let i = 0; i < 3; i++) utc += wall - Date.parse(localTime(new Date(utc), zone) + 'Z');
  if (localTime(new Date(utc), zone) !== value) throw Error('Invalid time for selected timezone');
  return new Date(utc).toISOString();
}
export function nextSlot(c: Settings, jobs: Row[], now = Date.now()) {
  const active = jobs.filter(j => !['cancelled', 'failed'].includes(j.state!) && j.due);
  const used = new Map<string, number>(),
    times = new Set<string>();
  for (const j of active) {
    const local = localTime(new Date(j.due!), c.zone),
      day = local.slice(0, 10);
    used.set(day, (used.get(day) || 0) + 1);
    times.add(local);
  }
  const today = Date.parse(localTime(new Date(now), c.zone).slice(0, 10) + 'T00:00Z');
  for (let i = 0; i < 366; i++) {
    const day = new Date(today + i * 86400000).toISOString().slice(0, 10);
    if ((used.get(day) || 0) >= c.limit) continue;
    for (const slot of c.slots.split(',').map(t => t.trim()).sort()) {
      const value = day + 'T' + slot;
      if (times.has(value)) continue;
      const d = toUTC(value, c.zone);
      if (Date.parse(d) > now) return d;
    }
  }
  throw Error('No available slots in the next year');
}
