import { z } from 'zod';
import { required } from './core.js';
// Public Facebook videos found through TinyFish web search. Facebook itself is not read or signed in to.
export type Found = { url: string; title: string; page: string; views?: number; reactions?: number; thumb?: string; note: string };
const amount = (s: string, word: string) => {
  const m = s.match(new RegExp('([\\d.,]+)\\s*([KMB]?)\\s+' + word, 'i'));
  if (!m) return undefined;
  const n = parseFloat(m[1].replaceAll(',', '')) * ({ K: 1e3, M: 1e6, B: 1e9 }[m[2].toUpperCase()] || 1);
  return Number.isFinite(n) ? Math.round(n) : undefined;
};
const text = (v: unknown, max: number) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';
// Facebook titles look like "28M views · 53K reactions | What happens | Page name".
export function tidy(r: any): Found | null {
  let url: URL;
  try {
    url = new URL(r.url);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(url.protocol) || !/^((www|web|m)\.)?facebook\.com$/.test(url.hostname)) return null;
  const parts = text(r.title, 1000).split(' | '),
    counted = /^[\d.,]+\s*[KMB]?\s+(views?|reactions?)\b/i.test(parts[0]);
  const views = counted ? amount(parts[0], 'views?') : undefined;
  if (!/\/(reel|videos)\/|^\/watch/.test(url.pathname) && views == null) return null;
  const query = url.pathname.startsWith('/watch') && url.searchParams.get('v') ? '?v=' + encodeURIComponent(url.searchParams.get('v')!) : '';
  const rest = counted ? parts.slice(1) : parts;
  const page = rest.length > 1 ? rest.pop()! : '';
  let thumb;
  try {
    const t = new URL(r.thumbnail_url);
    if (t.protocol === 'https:' && t.hostname.endsWith('.fbcdn.net')) thumb = t.href;
  } catch {/* Not every result has a picture. */}
  const note = text(r.snippet, 300);
  return { url: 'https://www.facebook.com' + url.pathname + query, title: rest.join(' | ').slice(0, 300) || 'Facebook video', page: page.slice(0, 100), views, reactions: counted ? amount(parts[0], 'reactions?') : undefined, thumb, note: /\p{L}/u.test(note) ? note : '' };
}
export async function find(input: unknown) {
  const b = z.object({ query: z.string().trim().min(2).max(200), country: z.enum(['', 'PK', 'IN', 'US', 'GB']), from: z.number().int().min(0).max(8) }).parse(input);
  const key = required('TINYFISH_API_KEY');
  const get = async (page: number) => {
    const q = new URLSearchParams({ query: b.query + ' million views', include_domains: 'facebook.com', include_thumbnail: 'true', page: String(page), ...(b.country ? { location: b.country } : {}) });
    const r = await fetch('https://api.search.tinyfish.ai?' + q, { headers: { 'X-API-Key': key }, signal: AbortSignal.timeout(25000) });
    if (r.status === 401 || r.status === 403) throw Error('Configure a valid TINYFISH_API_KEY. TinyFish refused this one.');
    if (r.status === 402) throw Error('Missing TinyFish credit. Check your TinyFish wallet.');
    if (r.status === 429) throw Error('Daily or per-minute TinyFish limit reached. Try again later.');
    if (!r.ok) throw Error('Cannot search right now. Try again in a minute.');
    const list = (await r.json()).results;
    return Array.isArray(list) ? list : [];
  };
  // Three pages at a time. One that fails is skipped if another one worked.
  const pages = await Promise.allSettled([0, 1, 2].map(n => get(b.from + n)));
  const good = pages.flatMap(p => p.status === 'fulfilled' ? [p.value] : []);
  const failed = pages.find(p => p.status === 'rejected');
  if (!good.length && failed) throw /^(Configure|Missing|Daily|Cannot)/.test(failed.reason?.message) ? failed.reason : Error('Cannot reach TinyFish. Try again in a minute.');
  const seen = new Map<string, Found>();
  for (const r of good.flat()) {
    const v = tidy(r);
    // The same video can appear under several links, but its number stays the same.
    const id = v?.url.match(/(\d{8,})\D*$/)?.[1] || v?.url;
    if (v && id && !(seen.get(id)?.views != null)) seen.set(id, v);
  }
  return { videos: [...seen.values()], next: b.from + 3 <= 8 ? b.from + 3 : null };
}
