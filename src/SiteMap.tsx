import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { host, toPost, videoPath } from '../server/seo';
import type { Clip, Settings } from './match';
import { date } from './ui';
const size = 20;
// Every page the website has for Google. Video pages can always be opened here; Google may list them only once SEO is on and saved.
export default function SiteMap({ posts, config, page }: { posts: Clip[]; config: Settings; page?: string }) {
  const [query, search] = useState(''),
    [at, turn] = useState(0);
  const domain = config.seo ? host(config.domain) : '';
  const all = useMemo(() => posts.filter(p => p.source === 'Graph' && p.url && (!page || p.page === page)).map(p => toPost(p.id, p))
    .sort((a, b) => String(b.published).localeCompare(String(a.published))).map(p => ({ ...p, path: videoPath(p) })), [posts, page]);
  const found = all.filter(p => (p.title + ' ' + p.path).toLowerCase().includes(query.trim().toLowerCase()));
  const pages = Math.max(1, Math.ceil(found.length / size)),
    now = Math.min(at, pages - 1);
  const site = domain ? 'https://' + domain : import.meta.env.DEV ? 'https://vitemini012-3fn5.vercel.app' : '';
  const link = (path: string, name: string) => <a className="open" href={site + path} target="_blank" rel="noreferrer" aria-label={'Open page: ' + name}>Open page ↗</a>;
  return <section className="library sitemap">
    <h3>Website site map</h3>
    <p>{all.length.toLocaleString()} video pages. {domain ? 'Google may list them. Changes can take about 10 minutes to show.' : 'You can open them here, but they are hidden from Google until you turn the pages on and save.'}</p>
    <ul className="log">{[['/', 'Home page'], ['/sitemap.xml', 'List of all pages for Google'], ['/robots.txt', 'Rules for search engines']].map(([path, name]) => <li key={path}><span><b>{name}</b><small>{path}</small></span>{domain || path === '/' ? link(path, name) : <small>Off until SEO is on</small>}</li>)}</ul>
    <div className="search"><Search /><input placeholder="Search video pages" aria-label="Search video pages" value={query} onChange={e => {
      search(e.target.value);
      turn(0);
    }} /></div>
    {!found.length ? <p>No video pages found.</p> : <ul className="log">{found.slice(now * size, now * size + size).map(p => <li key={p.id}><span><b dir="auto">{p.title}</b><small>{p.path}</small></span><time dateTime={p.published}>{date(p.published)}</time>{link(p.path, p.title)}</li>)}</ul>}
    <nav className="pager" aria-label="Site map pages">
      <button type="button" disabled={!now} onClick={() => turn(now - 1)}>‹ Previous</button>
      <span>Page {now + 1} of {pages}</span>
      <button type="button" disabled={now + 1 >= pages} onClick={() => turn(now + 1)}>Next ›</button>
    </nav>
  </section>;
}
