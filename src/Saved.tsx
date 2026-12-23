import { useState } from 'react';
import { remove, save, useRows } from './data';
import { date, fmt, type Run } from './ui';
import { Badge } from './components/ui/badge';
import { MenuItem, MoreMenu } from './components/ui/dropdown-menu';
import { Button } from './components/ui/button';
// Saved videos and saved ideas share this table, told apart by kind.
export const notes = 'video_categories';
const blank = { url: '', title: '', page: '', kind: 'Competitor', note: '', views: '', likes: '', comments: '', shares: '' };
type Form = typeof blank;
const kinds = ['Competitor', 'Trending'];
const counts = ['views', 'likes', 'comments', 'shares'] as const;
export function useNotes(idea: boolean) {
  const q = useRows(notes);
  const list = (q.data || []).filter(r => idea ? r.data.kind === 'Idea' : kinds.includes(r.data.kind)).sort((a, b) => b.created_at.localeCompare(a.created_at));
  return { list, q };
}
export default function Saved({ run, busy, talk }: { run: Run; busy: boolean; talk: (to: string) => void }) {
  const { list, q } = useNotes(false);
  const [f, set] = useState<Form>(blank),
    [id, edit] = useState(''),
    [show, filter] = useState('All');
  const field = (k: keyof Form, label: string, more: object = {}) => <label>{label}
    <input value={f[k]} onChange={e => set({ ...f, [k]: e.target.value })} {...more} />
  </label>;
  const reset = () => {
    set(blank);
    edit('');
  };
  const shown = list.filter(r => show === 'All' || r.data.kind === show);
  return <>
    <section>
      <h2>{id ? 'Edit saved video' : 'Save a video'}</h2>
      <p>Paste the link of a competitor or trending video. Facebook does not let this app read other Pages, so type the numbers you can see. Leave the rest empty.</p>
      <form onSubmit={e => {
        e.preventDefault();
        run(async () => {
          const url = f.url.trim();
          if (list.some(r => r.id !== id && r.data.url === url)) throw Error('This link is already saved.');
          const numbers = Object.fromEntries(counts.map(k => [k, f[k] === '' ? undefined : +f[k]]));
          await save(notes, id || crypto.randomUUID(), { ...f, url, title: f.title.trim(), page: f.page.trim(), ...numbers });
          reset();
        }, 'Video saved');
      }}>
        <div className="fields">
          {field('url', 'Video link', { type: 'url', required: true, pattern: 'https://.+', title: 'A link that starts with https://', maxLength: 2000, placeholder: 'https://www.facebook.com/reel/…' })}
          {field('title', 'Title or what happens in it', { required: true, maxLength: 300 })}
          {field('page', 'Page or creator', { maxLength: 100 })}
          <label>Type
            <select value={f.kind} onChange={e => set({ ...f, kind: e.target.value })}>{kinds.map(k => <option key={k}>{k}</option>)}</select>
          </label>
          {counts.map(k => <div key={k}>{field(k, k[0].toUpperCase() + k.slice(1), { type: 'number', min: 0, step: 1 })}</div>)}
        </div>
        <label>Why it works (your notes)
          <textarea rows={2} maxLength={1000} value={f.note} onChange={e => set({ ...f, note: e.target.value })} />
        </label>
        <div className="row">
          <Button type="submit" disabled={busy || q.isPending}>{id ? 'Save changes' : 'Save video'}</Button>
          {id && <button type="button" onClick={reset}>Cancel</button>}
        </div>
      </form>
    </section>
    <section>
      <div className="row between">
        <h2>Saved videos ({list.length})</h2>
        <div className="segment">{['All', ...kinds].map(k => <button key={k} aria-pressed={show === k} onClick={() => filter(k)}>{k}</button>)}</div>
      </div>
      {q.error ? <p role="alert">{q.error.message}</p> : !shown.length && <p>{q.isPending ? 'Loading…' : list.length ? 'No ' + show.toLowerCase() + ' videos saved.' : 'No videos saved yet. Add the first one above.'}</p>}
      <div className="notes">{shown.map(({ id: key, data: v, created_at }) => <article key={key}>
        <div className="row"><Badge tone={v.kind === 'Trending' ? 'good' : ''}>{v.kind}</Badge><small>{v.page || 'Unknown Page'} · saved {date(created_at)}</small></div>
        <h3 dir="auto">{v.title}</h3>
        <p>{counts.map(k => fmt(v[k]) + ' ' + k).join(' · ')}{v.views > 0 && [v.likes, v.comments, v.shares].some(n => n != null) && ' · ' + fmt(((v.likes || 0) + (v.comments || 0) + (v.shares || 0)) / v.views * 100) + '% engagement'}</p>
        {v.note && <p dir="auto">{v.note}</p>}
        <div className="row">
          <a href={v.url} target="_blank" rel="noreferrer">Open video ↗</a>
          <button onClick={() => talk('saved:' + key)}>Write comment</button>
          <MoreMenu label={'More for ' + v.title}>
            <MenuItem onSelect={() => {
              edit(key);
              set(Object.fromEntries(Object.entries(blank).map(([k, d]) => [k, String(v[k] ?? d)])) as Form);
              scrollTo({ top: 0 });
            }}>Edit</MenuItem>
            <MenuItem danger disabled={busy} onSelect={() => confirm('Delete this saved video?') && run(async () => {
              await remove(notes, key);
              if (id === key) reset();
            }, 'Deleted')}>Delete</MenuItem>
          </MoreMenu>
        </div>
      </article>)}</div>
    </section>
  </>;
}
