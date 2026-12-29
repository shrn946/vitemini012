import { useState, useRef, useEffect, useMemo, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Gauge, Video, Shield, Trash2, History, Settings as Gear, PanelLeft, Bell, RefreshCw, LogOut, Bookmark, MessageCircle, Lightbulb, FolderCheck, Compass, Globe, Images, Mail, TrendingUp } from 'lucide-react';
import { client, call, db, useRows, type Row } from './data';
import { defaults, engagement, seoScore, type Clip, type Link } from './match';
import { Brand, usePref, type Run } from './ui';
import { Button } from './components/ui/button';
import Dashboard from './Dashboard';
import Settings, { Connection } from './Settings';
import Library from './Library';
import Review from './Review';
import Saved from './Saved';
import Comments from './Comments';
import Ideas from './Ideas';
import Find from './Find';
import Report from './Report';
import Upload from './Upload';
import ImagePosts from './ImagePosts';
import Subscribers from './Subscribers';
import Traffic from './Traffic';
import { runWorker, thumbnail, checkpoint } from './scanner';
import { importArchive } from './archive';
const names: Record<number, string> = { 0: 'Dashboard', 1: 'Facebook Videos', 14: 'Protected Videos', 15: 'Deleted History', 16: 'Activity Logs', 17: 'Settings', 18: 'Notifications', 19: 'Saved Videos', 20: 'Comments', 21: 'Video Ideas', 22: 'Upload Report', 23: 'Find Videos', 25: 'Image Posts', 26: 'Subscribers', 27: 'Analytics' };
const menu: [number, typeof Gauge][] = [[0, Gauge], [27, TrendingUp], [1, Video], [25, Images], [22, FolderCheck], [23, Compass], [19, Bookmark], [20, MessageCircle], [21, Lightbulb], [26, Mail], [14, Shield], [15, Trash2], [16, History], [17, Gear]];
const heads: Record<number, string> = { 0: 'Library', 23: 'Grow', 14: 'Workspace' };
// Every page has its own address, so it can be bookmarked, refreshed, opened in a new tab and left with Back.
const slugs: Record<number, string> = { 0: '', 1: 'facebook-videos', 14: 'protected-videos', 15: 'deleted-history', 16: 'activity-logs', 17: 'settings', 18: 'notifications', 19: 'saved-videos', 20: 'comments', 21: 'video-ideas', 22: 'upload-report', 23: 'find-videos', 25: 'image-posts', 26: 'subscribers', 27: 'analytics' };
const addressOf = (page: number) => '/login' + (slugs[page] ? '/' + slugs[page] : '');
function pageAt() {
  // Facebook sends the admin back to /?facebook=…
  if (location.search.includes('facebook=')) return 1;
  const slug = location.pathname.replace(/^\/login\/?|\/$/g, '');
  return Number(Object.keys(slugs).find(key => slugs[Number(key)] === slug) || 0);
}
const empty: Row[] = [];
function flatten(rows: Row[]): Clip[] {
  return rows.map(r => ({
    ...r.data,
    id: r.id
  }));
}
export default function App({
  owner,
  email,
  theme
}: {
  owner: string;
  email: string;
  theme: ReactNode;
}) {
  const [page, go] = useState(pageAt),
    [collapsed, fold] = usePref('collapsed', innerWidth < 800);
  const [selected, select] = useState<string[]>([]),
    [item, open] = useState<Clip>(),
    [target, aim] = useState(''),
    [notice, tell] = useState(location.search.includes('facebook=failed') ? 'Facebook login failed. Check redirect URI and permissions.' : '');
  const [task, setTask] = useState(''),
    [progress, update] = useState([0, 0]),
    [paused, pause] = useState(false);
  const control = useRef({
    cancelled: false,
    paused: false
  });
  const localQ = useRows('local_videos'),
    postQ = useRows('facebook_posts'),
    linkQ = useRows('video_matches'),
    settings = useRows('app_settings'),
    protectedQ = useRows('protected_videos'),
    dup = useRows('duplicate_groups'),
    seo = useRows('seo_versions'),
    queue = useRows('upload_queue'),
    sync = useRows('sync_jobs'),
    search = useRows('saved_searches'),
    history = useRows('upload_history'),
    notifications = useRows('notifications');
  const snapshots = useRows('video_insights');
  const log = useRows(page === 15 ? 'deleted_history' : page === 16 ? 'activity_logs' : 'notifications');
  const status = useQuery({
    queryKey: ['status'],
    queryFn: () => call('status')
  });
  const config = useMemo(() => ({
    ...defaults,
    ...settings.data?.find(r => r.id === 'main')?.data
  }), [settings.data]);
  const locals = useMemo(() => flatten(localQ.data || empty), [localQ.data]);
  const posts = useMemo(() => flatten(postQ.data || empty).filter(v => !v.deleted && !v.images), [postQ.data]);
  const pictures = useMemo(() => flatten(postQ.data || empty).filter(v => !v.deleted && v.images), [postQ.data]);
  const links = useMemo(() => (linkQ.data || empty).map(r => r.data as Link), [linkQ.data]);
  const [results, setResults] = useState<{
    best: Record<string, {
      id: string;
      score: number;
    }>;
    groups: string[][];
  }>({
    best: {},
    groups: []
  });
  useEffect(() => {
    let current = true;
    const compact = (v: Clip) => ({
      ...v,
      thumb: undefined,
      description: undefined
    });
    runWorker({
      locals: locals.map(compact),
      posts: posts.map(compact),
      links,
      settings: config
    }).then(r => {
      if (current) setResults(r);
    }).catch(e => tell(e.message));
    return () => {
      current = false;
    };
  }, [locals, posts, links, config]);
  // The better texts of the older videos, used until one is edited here.
  const [texts, read] = useState<Record<string, string[]>>({});
  useEffect(() => void import('../server/texts').then(m => read(m.texts)), []);
  const jobs = queue.data || empty,
    versions = seo.data || empty;
  const groups = [...results.groups, ...(dup.data || empty).map(r => r.data.ids as string[])];
  const last = sync.data?.find(r => r.id === status.data?.selected)?.data;
  const postsByID = new Set(posts.map(v => v.id));
  const linked = new Map(links.filter(l => l.status === 'confirmed' && postsByID.has(l.post)).map(l => [l.local, l.post]));
  const duplicates = new Set(groups.flat()),
    protectedIds = new Set(protectedQ.data?.map(r => r.id));
  const scheduled = new Set(jobs.filter(j => ['queued', 'paused'].includes(j.state!)).map(j => j.data.local));
  const drafts = new Map([...versions].sort((a, b) => a.created_at.localeCompare(b.created_at)).map(r => [r.data.local, r.data]));
  const byId = new Map(posts.map(p => [p.id, p]));
  function enrich(v: Clip): Clip {
    const local = !!v.folder,
      match = linked.get(v.id) || results.best[v.id]?.id,
      uploaded = !local || linked.has(v.id);
    const p = byId.get(match),
      draft = drafts.get(v.id),
      web: string[] | undefined = local ? undefined : v.web || texts[v.id];
    return {
      ...v,
      match,
      uploaded,
      confidence: results.best[v.id]?.id === match ? results.best[v.id]?.score : undefined,
      duplicate: duplicates.has(v.id),
      protected: protectedIds.has(v.id) || (v.views ?? 0) > config.protect,
      scheduled: scheduled.has(v.id),
      rate: engagement(v),
      seo: draft?.score ?? seoScore(v),
      language: draft?.language || v.language,
      category: draft?.category || v.category,
      web,
      original: v.title,
      title: web?.[0] || v.title || p?.title || draft?.title,
      description: v.description || draft?.description,
      low: v.views != null && v.views < config.keep,
      high: v.views != null && v.views >= config.keep,
      status: v.missing ? 'Missing' : local ? v.error || (uploaded ? 'Confirmed' : match ? 'Review' : 'Unmatched') : v.status || 'Archive'
    };
  }
  const l = locals.map(enrich),
    p = posts.map(enrich),
    all = [...l, ...p];
  const lists: Record<number, Clip[]> = {
    1: p,
    14: all.filter(v => v.protected)
  };
  const busy = !!task;
  function start(label: string, fn: () => Promise<unknown>, message = 'Done') {
    if (busy) return;
    control.current = {
      paused: false,
      cancelled: false
    };
    pause(false);
    update([0, 0]);
    setTask(label);
    tell('');
    void (async () => {
      try {
        const result = await fn();
        tell(typeof result === 'string' ? result : message);
      } catch (e) {
        tell((e as Error).message || 'Operation failed');
      } finally {
        setTask('');
        void client.invalidateQueries();
      }
    })();
  }
  // New Facebook videos come in by themselves: on opening the app, on coming back to it, and while it is open.
  // The server asks Facebook at most once every two minutes, however often this runs.
  const working = useRef(busy);
  working.current = busy;
  const lined = useRef(jobs);
  lined.current = jobs;
  useEffect(() => {
    const look = async () => {
      if (document.hidden || working.current) return;
      const { added } = await fetch('/api/site?refresh').then(r => r.json()).catch(() => ({}));
      // Scheduled videos whose time has come: see whether Facebook has published them.
      const ready = lined.current.filter(j => j.state === 'verify' && Date.parse(j.data.at) < Date.now() - 60000);
      for (const j of ready) await call('upload-check', { id: j.id }).catch(() => {});
      if (added || ready.length) void client.invalidateQueries();
    };
    void look();
    const timer = setInterval(look, 125000);
    addEventListener('focus', look);
    return () => {
      clearInterval(timer);
      removeEventListener('focus', look);
    };
  }, []);
  const run: Run = (fn, msg) => start('Working', fn, msg);
  function navigate(i: number) {
    if (location.pathname !== addressOf(i)) window.history.pushState(null, '', addressOf(i));
    go(i);
    select([]);
    if (innerWidth < 800) fold(true);
  }
  useEffect(() => {
    // An unknown address, or Facebook's way back, becomes the address of the page that is shown.
    if (location.pathname !== addressOf(page)) window.history.replaceState(null, '', addressOf(page));
    const back = () => {
      go(pageAt());
      select([]);
      open(undefined);
    };
    addEventListener('popstate', back);
    return () => removeEventListener('popstate', back);
  }, []);
  useEffect(() => {
    document.title = names[page] + ' · MiniGiggles Video Manager';
  }, [page]);
  // Opens the Comments page on one video: 'post:' or 'saved:' followed by its id.
  function talk(to: string) {
    open(undefined);
    navigate(20);
    aim(to);
  }
  function count(n: number, t: number) {
    update([n, t]);
  }
  function syncPage(mode: string, resume = false) {
    start('Syncing Facebook', async () => {
      // An interrupted sync of the same kind carries on from its saved position.
      let cursor = resume || last?.mode === mode ? last?.next || undefined : undefined,
        n = 0;
      do {
        await checkpoint(control.current);
        const job = await call('sync', {
          mode,
          cursor
        });
        cursor = job.next;
        n = job.count;
        count(n, 0);
      } while (cursor);
      const records = await client.fetchQuery({
        queryKey: ['thumbnail-source'],
        queryFn: async () => (await postQ.refetch()).data || empty,
        staleTime: 0
      });
      for (const r of records) if (!r.data.frames && !r.data.images && r.data.thumb?.startsWith('https://')) {
        await checkpoint(control.current);
        const frames = await thumbnail(r.data.thumb).catch(() => null);
        if (frames) await call('thumbnail', {
          id: r.id,
          frames
        });
      }
      return n + ' video posts processed. Coverage may be incomplete.';
    });
  }
  const banner = <>{task && <div className="row bar">{task} · {progress[1] ? progress.join(' / ') : progress[0] + ' processed'}
      <progress value={progress[1] ? progress[0] : undefined} max={progress[1] || 1} />{task !== 'Working' && <>
        <button onClick={() => {
          control.current.paused = !paused;
          pause(!paused);
        }}>{paused ? 'Resume' : 'Pause'}</button>
        <button onClick={() => {
          control.current.cancelled = true;
        }}>Cancel</button>
      </>}</div>}{notice && <div className="alert row between" role="status">{notice}
      <button onClick={() => tell('')}>Dismiss</button>
    </div>}</>;
  const errors = [localQ, postQ, linkQ, settings, protectedQ, dup, seo, queue, sync, search, history, notifications, log].find(q => q.error);
  return <div className={'shell ' + (collapsed ? 'collapsed' : '')}>
    {!collapsed && <button className="scrim" aria-label="Close menu" onClick={() => fold(true)} />}
    <aside>
      <Brand />
      <nav>{menu.map(([i, Icon]) => <div key={i}>{heads[i] && <small>{heads[i]}</small>}
          <a href={addressOf(i)} aria-current={page === i ? 'page' : undefined} title={names[i]} onClick={e => {
            // Ctrl, Shift or the middle button open the page in a new tab, as with any link.
            if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            navigate(i);
          }}>
            <Icon />
            <span>{names[i]}</span>
          </a>
        </div>)}</nav>
    </aside>
 <main>
      <header>
        <div className="row">
          <button aria-label="Toggle sidebar" onClick={() => fold(!collapsed)}><PanelLeft /></button>
          <b className="on-phone">MiniGiggles</b>
          <a className="visit" href={import.meta.env.DEV ? 'https://theminigiggles.com/' : '/'} target="_blank" rel="noreferrer" title="Open the live MiniGiggles website" aria-label="Open the live MiniGiggles website"><Globe /><span>View website</span></a>
        </div>
        <div className="row">{theme}
          <button aria-label="Notifications" onClick={() => navigate(18)}>
            <Bell />{config.notifications && !!notifications.data?.length && <span className="count">{notifications.data.length}</span>}</button>
          <span className="avatar" title={email}>{email[0]?.toUpperCase()}</span>
          <button aria-label="Sign out" onClick={() => db.auth.signOut()}><LogOut /></button>
        </div>
      </header>
 <div className="content">
        <div className="row between heading">
          <div>
            <h1>{names[page]}</h1>
            <small>Last sync · {last?.completed ? new Date(last.completed).toLocaleString() : 'No completed sync'}</small>
          </div>
          <div className="row">
            <Button disabled={busy} onClick={() => status.data?.selected ? syncPage('latest') : navigate(1)}>
              <RefreshCw />{status.data?.selected ? 'Sync latest' : 'Connect Facebook'}</Button>
          </div>
        </div>
 {!item && banner}{errors && <p role="alert">{errors.error?.message}</p>}
 {localQ.isPending || postQ.isPending ? <div className="skeleton">Loading library…</div> : <>
 {page === 0 && <Dashboard insights={snapshots.data || empty} owner={owner} zone={config.zone} posts={p} metrics={[1, 14].map(i => [names[i], lists[i].length, i] as [string, number, number])} go={navigate} />}
 {page === 1 && <Upload owner={owner} status={status.data} config={config} jobs={jobs} run={run} busy={busy} banner={banner} />}
 {page === 1 && <section className="split">
            <div>
              <h2>Facebook Page</h2>
              <Connection run={run} status={status.data} />
            </div>
            <div>
            <h2>Sync</h2>
            <p>{last?.count ?? 0} posts in last sync · {p.filter(v => v.views != null).length} of {p.length} have views.</p>
            <div className="row">
 {['all', 'latest', 'stats'].map((mode, i) => <button disabled={busy || !status.data?.selected} key={mode} onClick={() => syncPage(mode)}>{['Sync all available', 'Sync latest', 'Refresh statistics'][i]}</button>)}{last?.next && <button onClick={() => syncPage(last.mode, true)}>Resume sync</button>}
            </div>
 <label>Import archive<input disabled={busy} type="file" accept=".zip,.json,.csv" onChange={e => {
                  const f = e.target.files?.[0];
                  if (f) start('Importing archive', async () => (await importArchive(f, control.current, count)) + ' records imported');
                  e.target.value = '';
                }} />
              </label>
            <small>{last?.partial ? 'Some figures are missing. ' : ''}{Object.keys(last?.denied || {}).length ? 'Not available from Facebook: ' + Object.entries(last?.denied || {}).map(([what, code]) => what + (code === 'none' ? ' (sent no figures)' : ' (error ' + code + ')')).join(', ') + '. ' : ''}Published posts and archives may omit videos. For Reels, views are plays.</small>
            </div>
          </section>}
 {lists[page] && <Library items={lists[page]} owner={owner} zone={config.zone} run={run} saved={search.data || empty} selected={selected} select={select} open={open} />}
 {[15, 16, 18].includes(page) && <section>{!log.data?.length && <div className="empty"><History /><h3>No records yet</h3><p>New ones are listed here, newest first.</p></div>}<ul className="log">{[...(log.data || empty)].sort((a, b) => b.created_at.localeCompare(a.created_at)).map(r => <li key={r.id}><span>{r.data.message || r.data.title || r.id}{r.data.record && <small>{r.data.record}</small>}</span>
              <time dateTime={r.created_at}>{new Date(r.created_at).toLocaleString()}</time>
            </li>)}</ul></section>}
 {page === 23 && <Find status={status.data} run={run} busy={busy} go={() => navigate(19)} />}
 {page === 19 && <Saved run={run} busy={busy} talk={talk} />}
 {page === 20 && <Comments posts={p} config={config} status={status.data} run={run} busy={busy} target={target} aim={aim} />}
 {page === 21 && <Ideas posts={p} config={config} status={status.data} run={run} busy={busy} />}
 {page === 22 && <Report config={config} edit={open} posts={p} owner={owner} status={status.data} run={run} busy={busy} banner={banner} />}
 {page === 25 && <ImagePosts posts={pictures.filter(v => !status.data?.selected || v.page === status.data.selected)} connected={!!status.data?.selected} run={run} busy={busy} />}
 {page === 26 && <Subscribers run={run} busy={busy} />}
 {page === 27 && <Traffic posts={p} run={run} />}
 {page === 17 && !settings.isPending && <Settings config={config} posts={posts} status={status.data} run={run} />}
 {item && <Review pageName={status.data?.pages?.find((p: any) => p.id === status.data?.selected)?.name || 'Select a Page'} item={item} posts={p} locals={l} owner={owner} links={links} config={config} versions={versions} jobs={jobs} run={run} close={() => open(undefined)} talk={talk} writes={!!status.data?.writes && !!status.data?.selected} busy={busy} banner={banner} />}
 </>}</div>
    </main>
  </div>;
}
