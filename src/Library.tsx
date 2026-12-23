import { useState } from 'react';
import { Search, LayoutGrid, List, Download, SlidersHorizontal } from 'lucide-react';
import { save, type Row } from './data';
import { usePref, title, date, Thumb, fmt, day, type Run } from './ui';
import { type Clip, engagement } from './match';
const filters = ['All videos', 'Uploaded', 'Unmatched', 'Duplicate', 'Missing local file', 'Low views', 'High views', 'No title', 'No description', 'Missing hashtags', 'SEO improvement required', 'Protected', 'Scheduled'];
import { exportRows } from './export';
type Props = {
  items: Clip[];
  owner: string;
  zone: string;
  run: Run;
  saved: Row[];
  selected: string[];
  select: (ids: string[]) => void;
  open: (v: Clip) => void;
};
export default function Library({
  items,
  owner,
  zone,
  run,
  saved,
  selected,
  select,
  open
}: Props) {
  const [grid, view] = usePref('grid', false),
    [advanced, toggle] = useState(false),
    [page, set] = useState(0);
  const [opened, remember] = usePref<string[]>(owner + 'opened', []);
  const [f, change] = usePref(owner + 'filters', {
    query: '',
    filter: filters[0],
    min: '',
    max: '',
    from: '',
    to: '',
    language: '',
    category: ''
  });
  function field(k: keyof typeof f) {
    return {
      value: f[k],
      onChange: (e: {
        target: {
          value: string;
        };
      }) => {
        change({
          ...f,
          [k]: e.target.value
        });
        set(0);
      }
    };
  }
  const filtered = items.filter(v => {
    const d = v.published ? day(v.published, zone) : '';
    return [v.name, v.title, v.description, v.id, v.category].join(' ').toLowerCase().includes(f.query.toLowerCase()) && (!f.min || v.duration! >= +f.min) && (!f.max || v.duration! <= +f.max) && (!f.from || d >= f.from) && (!f.to || d && d <= f.to) && (!f.language || v.language?.toLowerCase().includes(f.language.toLowerCase())) && (!f.category || v.category?.toLowerCase().includes(f.category.toLowerCase())) && [true, v.uploaded, !v.uploaded, v.duplicate, v.missing, v.low, v.high, !v.title, !v.description, !v.description?.includes('#'), (v.seo ?? 0) < 80, v.protected, v.scheduled][filters.indexOf(f.filter)];
  }).sort((a, b) => String(b.published || '').localeCompare(String(a.published || '')));
  const pages = Math.max(1, Math.ceil(filtered.length / 24)),
    p = Math.min(page, pages - 1),
    slice = filtered.slice(p * 24, p * 24 + 24);
  // The first and last page, and the ones around the current one; -1 marks a gap.
  const numbers = [...Array(pages).keys()].filter(n => n === 0 || n === pages - 1 || Math.abs(n - p) <= 2).flatMap((n, i, list) => i && n - list[i - 1] > 1 ? [-1, n] : [n]);
  const check = (ids: string[]) => <input aria-label="Select videos" type="checkbox" checked={!!ids.length && ids.every(id => selected.includes(id))} onChange={e => select(e.target.checked ? [...new Set([...selected, ...ids])] : selected.filter(id => !ids.includes(id)))} />;
  const info = (v: Clip) => <>
    <b>{title(v)}</b>
    <small>{v.name && v.title ? v.title : v.description || v.status}</small>
  </>;
  const link = (v: Clip) => {
    const mark = () => !opened.includes(v.id) && remember([...opened, v.id]);
    return v.url && <a href={v.url} target="_blank" rel="noreferrer" style={opened.includes(v.id) ? {
      color: '#c62828'
    } : undefined} onClick={mark} onAuxClick={mark}>Open post ↗</a>;
  };
  return <section className="library">
    <div className="row">
      <div className="search">
        <Search />
        <input placeholder="Search videos" aria-label="Search videos" {...field('query')} />
      </div>
 <select aria-label="Filter" {...field('filter')}>{filters.map(t => <option key={t}>{t}</option>)}</select>
 <button onClick={() => toggle(!advanced)}>
        <SlidersHorizontal />Filters</button>
 <button onClick={() => view(!grid)}>{grid ? <List /> : <LayoutGrid />}{grid ? 'List' : 'Grid'}</button>
 <button onClick={() => run(() => exportRows(filtered, false), 'CSV exported')}>
        <Download />CSV</button>
      <button onClick={() => run(() => exportRows(filtered, true), 'Workbook exported')}>Excel</button>
    </div>
 {advanced && <div className="row">{(['min', 'max', 'from', 'to', 'language', 'category'] as const).map((k, i) => <label key={k}>{i < 2 ? k + ' seconds' : k}
        <input type={i < 2 ? 'number' : i < 4 ? 'date' : 'text'} {...field(k)} />
      </label>)}
      <button onClick={() => {
        const id = prompt('Search name');
        if (id) run(() => save('saved_searches', id, f));
      }}>Save search</button>{saved.map(s => <button key={s.id} onClick={() => change(s.data as typeof f)}>{s.id}</button>)}</div>}
 <div className="row bar">{check(slice.map(v => v.id))} {filtered.length} results · {selected.length} selected<button onClick={() => select([])}>Clear selection</button>
      <button onClick={() => change({
        query: '',
        filter: filters[0],
        min: '',
        max: '',
        from: '',
        to: '',
        language: '',
        category: ''
      })}>Reset filters</button>
    </div>
 {!slice.length ? <div className="empty">
      <Search />
      <h3>No videos to show</h3>
      <p>Check your filters, scan a local folder or sync Facebook.</p>
    </div> : grid ? <div className="cards">{slice.map(v => <article key={v.id}>{check([v.id])}
        <button onClick={() => open(v)}>
          <Thumb v={v} />{info(v)}
          <small>{fmt(v.views)} views · {fmt(v.confidence)} match</small>
        </button>{link(v)}
      </article>)}</div> : <div className="scroll frame"><table>
        <thead><tr>{['', 'Video', 'Published', 'Seconds', 'Views', 'Likes', 'Reactions', 'Comments', 'Shares', 'Engagement %', 'Match %', 'SEO', 'Status', ''].map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
        <tbody>{slice.map(v => <tr key={v.id}>
            <td>{check([v.id])}</td>
            <td><button className="video" onClick={() => open(v)}>
                <Thumb v={v} />
                <div>{info(v)}</div>
              </button></td>
            <td>{date(v.published)}</td>{[v.duration, v.views, v.likes, v.reactions, v.comments, v.shares, engagement(v), v.confidence, v.seo].map((n, i) => <td key={i} className={n == null ? 'num none' : 'num'}>{n == null ? '—' : fmt(n)}</td>)}
            <td>{v.status && <span className="pill">{v.status}</span>}</td>
            <td className="actions"><button onClick={() => open(v)}>{v.folder ? 'Review' : 'Edit'}</button> {link(v)}</td>
          </tr>)}</tbody>
      </table></div>}
 <nav className="pager" aria-label="Video pages">
      <button disabled={!p} onClick={() => set(p - 1)}>‹ Previous</button>
      {numbers.map((n, i) => n < 0 ? <span key={'gap' + i}>…</span> : <button key={n} aria-label={'Page ' + (n + 1)} aria-current={n === p ? 'page' : undefined} onClick={() => set(n)}>{n + 1}</button>)}
      <button disabled={p + 1 >= pages} onClick={() => set(p + 1)}>Next ›</button>
    </nav>
    <small className="pager-note">Videos {filtered.length ? p * 24 + 1 : 0}–{p * 24 + slice.length} of {filtered.length}, newest first</small>
  </section>;
}
