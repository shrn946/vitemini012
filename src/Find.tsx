import { useState } from 'react';
import { Film, Search } from 'lucide-react';
import { call, save } from './data';
import { notes, useNotes } from './Saved';
import { fmt, type Run } from './ui';
import { Button } from './components/ui/button';
type Found = { url: string; title: string; page: string; views?: number; reactions?: number; thumb?: string; note: string };
type State = { query: string; country: string; videos: Found[]; next: number | null; done: string };
// Kept while the app is open, so coming back to this page does not use another search.
let last: State = { query: '', country: 'PK', videos: [], next: null, done: '' };
const examples = ['Pakistani funny kids', 'AI baby comedy', 'Urdu family comedy', 'cute toddler talking'];
const least: [string, number][] = [['Any views', -1], ['100,000 or more', 1e5], ['1 million or more', 1e6], ['10 million or more', 1e7]];
export default function Find({ status, run, busy, go }: { status: any; run: Run; busy: boolean; go: () => void }) {
  const { list, q } = useNotes(false);
  const [s, set] = useState(last),
    [min, limit] = useState(-1);
  const change = (next: Partial<State>) => set(last = { ...last, ...next });
  const ready = status?.configured?.TINYFISH_API_KEY;
  const search = (query: string, from = 0, country = s.country) => run(async () => {
    const r = await call('find', { query, country, from }) as { videos: Found[]; next: number | null };
    const old = from ? last.videos : [],
      known = new Set(old.map(v => v.url));
    const fresh = r.videos.filter(v => !known.has(v.url));
    change({ query, videos: [...old, ...fresh], next: r.next, done: query });
    return fresh.length ? fresh.length + ' videos found' : 'No more videos found. Try other words.';
  });
  const saved = new Set(list.map(r => r.data.url));
  const shown = s.videos.filter(v => min < 0 || (v.views ?? -1) >= min).sort((a, b) => (b.views ?? -1) - (a.views ?? -1));
  return <>
    <section>
      <h2>Find top Facebook videos</h2>
      <p>Searches the web with TinyFish for popular public videos on Facebook, most viewed first. Save the good ones, then use them for comments and new ideas.</p>
      <form className="row" onSubmit={e => {
        e.preventDefault();
        search(s.query.trim());
      }}>
        <div className="search"><Search /><input aria-label="What to search for" placeholder="Pakistani funny kids" required minLength={2} maxLength={200} value={s.query} onChange={e => change({ query: e.target.value })} /></div>
        <select aria-label="Country" value={s.country} onChange={e => change({ country: e.target.value })}>{[['PK', 'Pakistan'], ['IN', 'India'], ['GB', 'United Kingdom'], ['US', 'United States'], ['', 'Any country']].map(([k, name]) => <option key={k} value={k}>{name}</option>)}</select>
        <Button type="submit" disabled={busy || !ready}>Search</Button>
      </form>
      <div className="row examples">{examples.map(t => <button key={t} disabled={busy || !ready} onClick={() => search(t)}>{t}</button>)}</div>
      {status && !ready && <small role="status">{['localhost', '127.0.0.1'].includes(location.hostname) ? 'Search is off here: add TINYFISH_API_KEY to the .env.local file, then refresh.' : 'Search is off: add TINYFISH_API_KEY in Vercel, then redeploy.'}</small>}
      <small>Each search uses three requests of your TinyFish allowance.</small>
    </section>
    {s.done && <section>
      <div className="row between">
        <h2>{shown.length} videos for “{s.done}”</h2>
        <div className="row">
          <select aria-label="Least views" value={min} onChange={e => limit(+e.target.value)}>{least.map(([name, n]) => <option key={n} value={n}>{name}</option>)}</select>
          <button onClick={go}>Open Saved Videos</button>
        </div>
      </div>
      <p>Views and reactions are what the search engine last saw, so they can be out of date. A dash means they were not shown.</p>
      <div className="notes found">{shown.map(v => <article key={v.url}>
        {v.thumb ? <img className="thumb" loading="lazy" referrerPolicy="no-referrer" src={v.thumb} alt="" /> : <span className="thumb"><Film /></span>}
        <strong>{fmt(v.views)} views</strong>
        <small>{fmt(v.reactions)} reactions{v.page && ' · ' + v.page}</small>
        <h3 dir="auto">{v.title}</h3>
        <div className="row">
          <a href={v.url} target="_blank" rel="noreferrer">Open video ↗</a>
          <button disabled={busy || q.isPending || saved.has(v.url)} onClick={() => run(() => save(notes, crypto.randomUUID(), { kind: 'Trending', url: v.url, title: v.title, page: v.page, note: v.note === v.title ? '' : v.note, views: v.views, likes: v.reactions }), 'Added to Saved Videos')}>{saved.has(v.url) ? 'Saved' : 'Save'}</button>
        </div>
      </article>)}</div>
      {!shown.length && <p>No videos here. Choose fewer views or try other words.</p>}
      {s.next != null && <button disabled={busy || !ready} onClick={() => search(s.done, s.next!)}>Find more</button>}
    </section>}
  </>;
}
