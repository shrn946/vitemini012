import type { Row } from './data';
import { usePref, day, hour, sum, title, fmt } from './ui';
import { engagement, type Clip } from './match';
import { CalendarDays, ChartNoAxesCombined } from 'lucide-react';
import { lazy, Suspense } from 'react';
const Chart = lazy(() => import('./Chart'));
export function bestHour(posts: Clip[], zone: string) {
  const hours = new Map<string, number[]>();
  for (const p of posts) if (p.published && p.views != null) {
    const h = hour(p.published, zone);
    hours.set(h, [...(hours.get(h) || []), p.views]);
  }
  return [...hours].map(([h, v]) => ({
    h,
    avg: v.reduce((a, b) => a + b) / v.length,
    n: v.length
  })).sort((a, b) => b.avg - a.avg)[0];
}
export default function Dashboard({
  insights,
  posts,
  metrics,
  zone,
  owner,
  go
}: {
  insights: Row[];
  posts: Clip[];
  metrics: [string, number, number][];
  zone: string;
  owner: string;
  go: (i: number) => void;
}) {
  const [range, set] = usePref(owner + 'range', 'All time'),
    [from, start] = usePref(owner + 'from', ''),
    [to, end] = usePref(owner + 'to', '');
  const [chart, choose] = usePref(owner + 'chart', 'Views by publication day');
  const dates = (days: number) => day(new Date(Date.now() - 86400000 * days).toISOString(), zone);
  const filtered = posts.filter(p => {
    if (range === 'All time') return true;
    if (!p.published) return false;
    const d = day(p.published, zone);
    return range === 'Custom' ? (!from || d >= from) && (!to || d <= to) : range === 'Yesterday' ? d === dates(1) : d >= dates((parseInt(range) || 1) - 1) && d <= dates(0);
  });
  const rates = filtered.map(engagement).filter((r): r is number => r != null);
  const buckets = new Map<string, number[]>();
  if (chart === 'Daily view changes') {
    const latest = new Map<string, number>();
    const ids = new Set(filtered.map(p => p.id));
    for (const row of [...insights].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
      const {
        post,
        views
      } = row.data;
      if (!ids.has(post) || !Number.isFinite(views)) continue;
      const previous = latest.get(post);
      latest.set(post, views);
      if (previous == null) continue;
      const key = day(row.created_at, zone);
      const list = buckets.get(key) || [];
      list.push(views - previous);
      buckets.set(key, list);
    }
  } else for (const p of filtered) {
    if (!p.published) continue;
    const d = day(p.published, zone),
      dt = new Date(d + 'T00:00:00Z');
    const key = chart.includes('performing') ? title(p).slice(0, 24) + ' · ' + p.id.slice(-6) : chart === 'Best days' ? dt.toLocaleDateString('en', {
      weekday: 'short',
      timeZone: 'UTC'
    }) : chart === 'Best hours' ? hour(p.published, zone) + ':00' : chart === 'Monthly' ? d.slice(0, 7) : chart === 'Weekly' ? new Date(+dt - (dt.getUTCDay() + 6) % 7 * 86400000).toISOString().slice(0, 10) : d;
    const val = chart === 'Uploads' ? 1 : chart === 'Engagement' ? engagement(p) : p.views;
    if (val != null) buckets.set(key, [...(buckets.get(key) || []), val]);
  }
  const data = [...buckets].map(([name, vs]) => ({
    name,
    value: +(vs.reduce((a, b) => a + b) / (/Best|Engagement/.test(chart) ? vs.length : 1)).toFixed(2)
  })).sort((a, b) => /Best|Top/.test(chart) ? b.value - a.value : chart.startsWith('Lowest') ? a.value - b.value : a.name.localeCompare(b.name));
  return <>
    <div className="stats">{metrics.map(([name, n, i]) => <button key={name} onClick={() => go(i)}>
        <span>{name}</span>
        <strong>{fmt(n)}</strong>
      </button>)}</div>
 <section>
      <div className="row between">
        <h2>Performance</h2>
        <div className="row">
          <CalendarDays />
          <select aria-label="Publication range" value={range} onChange={e => set(e.target.value)}>{['Today', 'Yesterday', '7 days', '30 days', '90 days', 'All time', 'Custom'].map(v => <option key={v}>{v}</option>)}</select>{range === 'Custom' && <>
            <input type="date" value={from} onChange={e => start(e.target.value)} />
            <input type="date" value={to} onChange={e => end(e.target.value)} />
          </>}</div>
      </div>
 <div className="row totals">{['views', 'reactions', 'comments', 'shares', 'engagement'].map(k => <div key={k}>
          <small>{k}</small>
          <strong>{k === 'engagement' ? rates.length ? fmt(rates.reduce((a, b) => a + b) / rates.length) + '%' : '—' : fmt(sum(filtered, k))}</strong>
        </div>)}</div>
 <select aria-label="Chart" value={chart} onChange={e => choose(e.target.value)}>{['Views by publication day', 'Daily view changes', 'Weekly', 'Monthly', 'Top performing', 'Lowest performing', 'Uploads', 'Engagement', 'Best days', 'Best hours'].map(v => <option key={v}>{v}</option>)}</select>
 {data.length ? <Suspense fallback={<p>Loading chart…</p>}><Chart data={chart.includes('performing') ? data.slice(0, 10) : data} /></Suspense> : <div className="empty">
        <ChartNoAxesCombined />
        <h3>No measurements available</h3>
        <p>Sync Facebook or import an archive to see performance.</p>
      </div>}
 <small>{chart === 'Daily view changes' ? 'Changes since the preceding snapshot are credited to the sync day. At least two readings are needed. ' : ''}Lifetime metrics grouped by publication date in {zone}. Best days and hours use mean views. Engagement uses interactions divided by reach, or by views when reach is unknown. Missing values are excluded.</small>
    </section>
  </>;
}
