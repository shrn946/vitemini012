import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Film, Search, X } from 'lucide-react';
import { call, db, remove, save, type Row } from './data';
import { notes, useNotes } from './Saved';
import { date, fmt, type Run } from './ui';
import { Button } from './components/ui/button';
type Found = { url: string; title: string; page: string; views?: number; reactions?: number; thumb?: string; note: string };
type State = { query: string; country: string; videos: Found[]; next: number | null; done: string; area: string };
// Kept while the app is open. Every search is also stored as find:COUNTRY:WORDS, so opening it again is free.
const table = 'video_fingerprints';
const keyOf = (query: string, country: string) => 'find:' + country + ':' + query.toLowerCase();
async function stored() {
  const { data, error } = await db.from(table).select('*').like('id', 'find:%').limit(500);
  if (error) throw error;
  return (data as Row[]).sort((a, b) => b.data.at.localeCompare(a.data.at));
}
let last: State = { query: '', country: 'PK', videos: [], next: null, done: '', area: '' };
const examples = ['Pakistani funny kids', 'AI baby comedy', 'Urdu family comedy', 'cute toddler talking',
  // Picked from the Page's own themes; each found videos with over a million views (December 2026).
  'cute baby attitude', 'shararti bachay funny', 'AI baby talking Urdu', 'AI kids viral reel', 'desi mom and kid comedy', 'chota molvi funny', 'teacher student funny Urdu', 'cute girl funny talking Urdu', 'Punjabi funny kids', 'biwi shohar funny kids'];
const least: [string, number][] = [['Any views', -1], ['100,000 or more', 1e5], ['1 million or more', 1e6], ['10 million or more', 1e7]];
const size = 25;
export default function Find({ status, run, busy, go }: { status: any; run: Run; busy: boolean; go: () => void }) {
  const { list, q } = useNotes(false);
  const [s, set] = useState(last),
    [min, limit] = useState(-1),
    [at, turn] = useState(0);
  const change = (next: Partial<State>) => set(last = { ...last, ...next });
  // No search chosen: every saved video in one table.
  const everything = () => {
    change({ query: '', videos: [], next: null, done: '', area: '' });
    turn(0);
  };
  const ready = status?.configured?.TINYFISH_API_KEY;
  const past = useQuery({ queryKey: [table, 'find'], queryFn: stored });
  const open = (r: Row) => {
    change({ query: r.data.query, country: r.data.country, videos: r.data.videos, next: r.data.next, done: r.data.query, area: r.data.country });
    turn(0);
  };
  const current = keyOf(s.done, s.area);
  const search = (query: string, from = 0, country = s.country) => run(async () => {
    const id = keyOf(query, country);
    const r = await call('find', { query, country, from }) as { videos: Found[]; next: number | null };
    // Searching again adds to what was found before and brings its numbers up to date.
    const old: Found[] = last.done && id === keyOf(last.done, last.area) ? last.videos : past.data?.find(p => p.id === id)?.data.videos || [];
    const all = new Map(old.map(v => [v.url, v]));
    const added = r.videos.filter(v => !all.has(v.url)).length;
    r.videos.forEach(v => all.set(v.url, v));
    const videos = [...all.values()];
    change({ query, country, videos, next: r.next, done: query, area: country });
    if (!from) turn(0);
    if (videos.length) await save(table, id, { query, country, videos, next: r.next, at: new Date().toISOString() });
    return added ? added + ' new videos found and saved' : 'No new videos found. Try other words.';
  });
  // A search made before opens from the saved copy.
  const pick = (query: string) => {
    const old = past.data?.find(p => p.id === keyOf(query, s.country));
    if (old) open(old);
    else search(query);
  };
  const saved = new Set(list.map(r => r.data.url));
  // Oldest search first, so the newest numbers win when a video was found twice.
  const videos: Found[] = s.done ? s.videos : [...new Map([...past.data || []].reverse().flatMap(r => (r.data.videos as Found[]).map(v => [v.url, v] as const))).values()];
  const shown = videos.filter(v => min < 0 || (v.views ?? -1) >= min).sort((a, b) => (b.views ?? -1) - (a.views ?? -1));
  const pages = Math.max(1, Math.ceil(shown.length / size)),
    here = Math.min(at, pages - 1);
  return <>
    <section>
      <h2>Find top Facebook videos</h2>
      <p>Searches the web with TinyFish for popular public videos on Facebook, most viewed first. Everything found is saved automatically in the table below. Add the good ones to Saved Videos to use them for comments and new ideas.</p>
      <form className="row" onSubmit={e => {
        e.preventDefault();
        search(s.query.trim());
      }}>
        <div className="search"><Search /><input aria-label="What to search for" placeholder="Pakistani funny kids" required minLength={2} maxLength={200} value={s.query} onChange={e => change({ query: e.target.value })} /></div>
        <select aria-label="Country" value={s.country} onChange={e => change({ country: e.target.value })}>{[['PK', 'Pakistan'], ['IN', 'India'], ['GB', 'United Kingdom'], ['US', 'United States'], ['', 'Any country']].map(([k, name]) => <option key={k} value={k}>{name}</option>)}</select>
        <Button type="submit" disabled={busy || !ready}>Search</Button>
      </form>
      <div className="row examples">{examples.map(t => <button key={t} disabled={busy || !ready || past.isPending} onClick={() => pick(t)}>{t}</button>)}</div>
      {status && !ready && <small role="status">{['localhost', '127.0.0.1'].includes(location.hostname) ? 'Search is off here: add TINYFISH_API_KEY to the .env.local file, then refresh.' : 'Search is off: add TINYFISH_API_KEY in Vercel, then redeploy.'}</small>}
      <small>Each new search uses three requests of your TinyFish allowance. Opening a saved one uses none.</small>
    </section>
    {past.error && <p role="alert">Saved searches could not be loaded.</p>}
    {!!past.data?.length && <section>
      <h2>Saved searches</h2>
      <div className="row examples"><button aria-pressed={!s.done} onClick={everything}>All videos</button>{past.data.map(r => <span className="kept" key={r.id}>
        <button aria-pressed={r.id === current} title={'Searched ' + date(r.data.at)} onClick={() => open(r)}>{r.data.query}{r.data.country && ' · ' + r.data.country} ({r.data.videos.length})</button>
        <button disabled={busy} aria-label={'Remove saved search ' + r.data.query} onClick={() => run(async () => {
          await remove(table, r.id);
          if (r.id === current) everything();
        }, 'Saved search removed')}><X size={13} /></button>
      </span>)}</div>
    </section>}
    {(s.done || !!past.data?.length) && <section className="library">
      <div className="row between">
        <h2>{s.done ? shown.length + ' videos for “' + s.done + '”' : 'All ' + shown.length + ' videos found'}</h2>
        <div className="row">
          <select aria-label="Least views" value={min} onChange={e => {
            limit(+e.target.value);
            turn(0);
          }}>{least.map(([name, n]) => <option key={n} value={n}>{name}</option>)}</select>
          {s.done && <button disabled={busy || !ready} onClick={() => search(s.done, 0, s.area)}>Search again</button>}
          <button onClick={go}>Open Saved Videos</button>
        </div>
      </div>
      <p>Views and reactions are what the search engine last saw, so they can be out of date. A dash means they were not shown.</p>
      {shown.length ? <div className="scroll frame"><table className="found">
        <thead><tr><th>#</th><th>Video</th><th className="num">Views</th><th className="num">Reactions</th><th>Page</th><th>Actions</th></tr></thead>
        <tbody>{shown.slice(here * size, here * size + size).map((v, i) => <tr key={v.url}>
          <td>{here * size + i + 1}</td>
          <td><a className="video row" href={v.url} target="_blank" rel="noreferrer">
            {v.thumb ? <img className="thumb" loading="lazy" referrerPolicy="no-referrer" src={v.thumb} alt="" onError={e => {
              // Facebook's picture links stop working after a while.
              e.currentTarget.style.visibility = 'hidden';
            }} /> : <span className="thumb"><Film /></span>}
            <b dir="auto" title={v.title}>{v.title}</b>
          </a></td>
          <td className="num"><b>{fmt(v.views)}</b></td>
          <td className="num">{fmt(v.reactions)}</td>
          <td className="by" dir="auto" title={v.page}>{v.page || '-'}</td>
          <td><button disabled={busy || q.isPending || saved.has(v.url)} onClick={() => run(() => save(notes, crypto.randomUUID(), { kind: 'Trending', url: v.url, title: v.title, page: v.page, note: v.note === v.title ? '' : v.note, views: v.views, likes: v.reactions }), 'Added to Saved Videos')}>{saved.has(v.url) ? 'In Saved Videos' : 'Add to Saved Videos'}</button></td>
        </tr>)}</tbody>
      </table></div> : <p>No videos here. Choose fewer views or try other words.</p>}
      {pages > 1 && <nav className="pager" aria-label="Pages">
        <button disabled={!here} onClick={() => turn(here - 1)}>Previous</button>
        <span>Page {here + 1} of {pages}</span>
        <button disabled={here === pages - 1} onClick={() => turn(here + 1)}>Next</button>
      </nav>}
      {s.done && s.next != null && <button disabled={busy || !ready} onClick={() => search(s.done, s.next!, s.area)}>Find more</button>}
    </section>}
  </>;
}
