import { useMemo, useState } from 'react';
import { Copy } from 'lucide-react';
import { toPost, videoPath } from '../server/seo';
import type { Clip } from './match';
import { title, usePref, type Run } from './ui';
import { Button } from './components/ui/button';
const site = 'https://theminigiggles.com';
const spots: [string, string, string][] = [
  ['Facebook post', 'facebook', 'post'], ['Facebook comment', 'facebook', 'comment'], ['Facebook Page profile', 'facebook', 'profile'],
  ['Instagram profile', 'instagram', 'profile'], ['Instagram story', 'instagram', 'story'], ['TikTok profile', 'tiktok', 'profile'],
  ['YouTube description', 'youtube', 'description'], ['YouTube channel', 'youtube', 'profile'], ['WhatsApp message', 'whatsapp', 'message']
];
const pages: [string, string][] = [['Home page', '/'], ['All videos', '/videos'], ['Comedy categories', '/topics'], ['Stories', '/stories'], ['Gallery', '/gallery']];
// The address a visitor opens, with a note for Google Analytics about where the link was placed.
export function linkFor(page: string, source: string, spot: string, own: string) {
  let u: URL;
  try {
    u = new URL(page.trim() || '/', site);
  } catch {
    return '';
  }
  if (u.origin !== site && u.origin !== 'https://www.theminigiggles.com') return '';
  const name = own.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
  return site + u.pathname + '?' + new URLSearchParams({ utm_source: source, utm_medium: 'social', utm_campaign: spot + (name && '-' + name) });
}
export default function LinkMaker({ posts, run }: { posts: Clip[]; run: Run }) {
  const [at, place] = usePref('link-spot', 0), [page, choose] = useState('/'), [other, type] = useState(''), [own, call] = useState('');
  const videos = useMemo(() => posts.filter(p => p.source === 'Graph' && p.url).sort((a, b) => String(b.published).localeCompare(String(a.published))).slice(0, 60).map(p => [title(p), videoPath(toPost(p.id, p))]), [posts]);
  const [, source, spot] = spots[at] || spots[0], link = linkFor(page === 'other' ? other : page, source, spot, own);
  return <section className="link-maker">
    <h2>Link maker</h2>
    <p>Apps often hide where a visitor came from. Use a link from here when you post, and Google Analytics shows which place brought them.</p>
    <div className="fields">
      <label>Where will you put the link?<select value={at} onChange={e => place(Number(e.target.value))}>{spots.map(([name], i) => <option key={name} value={i}>{name}</option>)}</select></label>
      <label>Which page should open?<select value={page} onChange={e => choose(e.target.value)}>
        <optgroup label="Pages">{pages.map(([name, path]) => <option key={path} value={path}>{name}</option>)}</optgroup>
        {!!videos.length && <optgroup label="Newest videos">{videos.map(([name, path]) => <option key={path} value={path}>{name}</option>)}</optgroup>}
        <option value="other">Another page…</option>
      </select></label>
      {page === 'other' && <label>Address of the page<input value={other} onChange={e => type(e.target.value)} placeholder={site + '/video/…'} /></label>}
      <label>Your own note (optional)<input maxLength={40} value={own} onChange={e => call(e.target.value)} placeholder="eid" /></label>
    </div>
    {link ? <div className="made-link"><code>{link}</code><Button onClick={() => run(() => navigator.clipboard.writeText(link), 'Link copied')}><Copy />Copy link</Button></div>
      : <p role="alert">This address is not a page of theminigiggles.com.</p>}
  </section>;
}
