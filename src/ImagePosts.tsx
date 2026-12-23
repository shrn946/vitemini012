import { useState } from 'react';
import { Search, Images } from 'lucide-react';
import { call } from './data';
import type { Clip } from './match';
import { date, fmt, type Run } from './ui';
import { pictureUrl } from './Pictures';
import { Badge } from './components/ui/badge';
import { Button } from './components/ui/button';
const size = 24;
export default function ImagePosts({ posts, connected, run, busy }: { posts: Clip[]; connected: boolean; run: Run; busy: boolean }) {
  const [query, search] = useState(''),
    [at, turn] = useState(0),
    [found, tell] = useState<number>();
  const all = [...posts].sort((a, b) => String(b.published).localeCompare(String(a.published)));
  const shown = all.filter(p => (p.description || '').toLowerCase().includes(query.trim().toLowerCase()));
  const pages = Math.max(1, Math.ceil(shown.length / size)),
    now = Math.min(at, pages - 1);
  return <section className="library image-posts">
    <div className="row between">
      <p>{all.length.toLocaleString()} image posts. They are shown under Pictures on the website. New ones come in by themselves.</p>
      <Button disabled={busy || !connected} onClick={() => run(async () => {
        let next: string | undefined, count = 0;
        do {
          const r: { next?: string; count: number } = await call('sync-pictures', { restart: !next });
          ({ next, count } = r);
          tell(count);
        } while (next);
      }, 'All image posts are up to date')}>Get all image posts</Button>
    </div>
    {busy && found !== undefined && <p role="status">{found.toLocaleString()} image posts found so far…</p>}
    {!connected && <p>Connect Facebook first, on the Facebook Videos page.</p>}
    <div className="search"><Search /><input placeholder="Search text and hashtags" aria-label="Search text and hashtags" value={query} onChange={e => {
      search(e.target.value);
      turn(0);
    }} /></div>
    {!shown.length ? <div className="empty"><Images /><h3>{query ? 'No image posts found' : 'No image posts yet'}</h3>{!query && <p>Press Get all image posts to bring in the old ones.</p>}</div>
      : <div className="notes">{shown.slice(now * size, now * size + size).map(p => <article key={p.id}>
        <div className="shots">{(p.images as { id: string }[]).map((image, n) => <a key={image.id} href={pictureUrl(p.id, n)} target="_blank" rel="noreferrer" aria-label={'Open picture ' + (n + 1) + ' larger'}><img loading="lazy" src={pictureUrl(p.id, n, true)} alt="" /></a>)}</div>
        <div className="row"><small>{date(p.published)}</small>{(p.images as unknown[]).length > 1 && <Badge>{(p.images as unknown[]).length} pictures</Badge>}</div>
        <p className="post-text" dir="auto">{p.description || 'No text'}</p>
        <small>{fmt(p.reactions)} reactions · {fmt(p.comments)} comments · {fmt(p.shares)} shares</small>
        <a href={p.url} target="_blank" rel="noreferrer">Open on Facebook ↗</a>
      </article>)}</div>}
    {pages > 1 && <nav className="pager" aria-label="Image post pages">
      <button disabled={!now} onClick={() => turn(now - 1)}>‹ Previous</button>
      <span>Page {now + 1} of {pages}</span>
      <button disabled={now + 1 >= pages} onClick={() => turn(now + 1)}>Next ›</button>
    </nav>}
  </section>;
}
