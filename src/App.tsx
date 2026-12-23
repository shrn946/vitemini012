import { useState, useRef, useEffect, useMemo, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Gauge, Video, Folder, ScanLine, GitCompare, CheckCheck, Unlink, Copy, FileQuestion, TrendingDown, Sparkles, Upload, Repeat, Calendar, Shield, Trash2, History, Settings as Gear, PanelLeft, Bell, RefreshCw, LogOut, FolderOpen } from 'lucide-react';
import { client, call, db, useRows, save, type Row } from './data';
import { defaults, engagement, type Clip, type Link } from './match';
import { Brand, usePref, type Run, title } from './ui';
import { Button } from './components/ui/button';
import Dashboard from './Dashboard';
import Settings, { Connection } from './Settings';
import Library from './Library';
import Review, { generate } from './Review';
import Distribute from './Distribute';
import Queue from './Queue';
import { collect, cached, scan, runWorker, media, thumbnail, checkpoint, type Directory } from './scanner';
import { importArchive } from './archive';
const names = ['Dashboard', 'Facebook Videos', 'Local Videos', 'Scan Folder', 'Video Matching', 'Already Uploaded', 'Unmatched Videos', 'Duplicate Videos', 'Missing Local Videos', 'Low Performance', 'AI SEO Studio', 'Upload Manager', 'Re-upload Manager', 'Scheduled Videos', 'Protected Videos', 'Deleted History', 'Activity Logs', 'Settings', 'Notifications'];
const icons = [Gauge, Video, Folder, ScanLine, GitCompare, CheckCheck, Unlink, Copy, FileQuestion, TrendingDown, Sparkles, Upload, Repeat, Calendar, Shield, Trash2, History, Gear];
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
  const [page, go] = usePref(owner + 'page', location.search.includes('facebook=') ? 1 : 0),
    [collapsed, fold] = usePref('collapsed', innerWidth < 800);
  const [selected, select] = useState<string[]>([]),
    [item, open] = useState<Clip>(),
    [notice, tell] = useState(location.search.includes('facebook=failed') ? 'Facebook login failed. Check redirect URI and permissions.' : '');
  const [task, setTask] = useState(''),
    [progress, update] = useState([0, 0]),
    [paused, pause] = useState(false);
  const control = useRef({
    cancelled: false,
    paused: false
  });
  const [folder, choose] = useState<Directory>(),
    [fallback, setFiles] = useState<File[]>([]);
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
  const posts = useMemo(() => flatten(postQ.data || empty).filter(v => !v.deleted), [postQ.data]);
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
      draft = drafts.get(v.id);
    return {
      ...v,
      match,
      uploaded,
      confidence: results.best[v.id]?.id === match ? results.best[v.id]?.score : undefined,
      duplicate: duplicates.has(v.id),
      protected: protectedIds.has(v.id) || (v.views ?? 0) > config.protect,
      scheduled: scheduled.has(v.id),
      rate: engagement(v),
      seo: draft?.score,
      language: draft?.language || v.language,
      category: draft?.category || v.category,
      title: v.title || p?.title || draft?.title,
      description: v.description || draft?.description,
      low: v.views != null && v.views < config.keep,
      high: v.views != null && v.views >= config.keep,
      status: v.missing ? 'Missing' : local ? v.error || (uploaded ? 'Confirmed' : match ? 'Review' : 'Unmatched') : v.status || 'Archive'
    };
  }
  const l = locals.map(enrich),
    p = posts.map(enrich),
    all = [...l, ...p],
    allMap = new Map(all.map(v => [v.id, v]));
  const lists: Record<number, Clip[]> = {
    1: p,
    2: l,
    4: l.filter(v => !v.uploaded && v.match),
    5: l.filter(v => v.uploaded),
    6: l.filter(v => !v.uploaded),
    7: all.filter(v => v.duplicate),
    8: l.filter(v => v.missing),
    9: p.filter(v => v.low),
    10: l,
    11: l,
    12: l.filter(v => v.uploaded),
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
  const run: Run = (fn, msg) => start('Working', fn, msg);
  function navigate(i: number) {
    go(i);
    select([]);
    if (innerWidth < 800) fold(true);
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
      for (const r of records) if (!r.data.frames && r.data.thumb?.startsWith('https://')) {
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
  const marked = l.filter(v => selected.includes(v.id));
  return <div className={'shell ' + (collapsed ? 'collapsed' : '')}>
    <aside>
      <Brand />
      <nav>{icons.map((Icon, i) => <div key={i}>{[0, 4, 10, 14].includes(i) && <small>{({
              0: 'Library',
              4: 'Review',
              10: 'Publishing',
              14: 'Workspace'
            } as Record<number, string>)[i]}</small>}
          <button aria-current={page === i ? 'page' : undefined} title={names[i]} onClick={() => navigate(i)}>
            <Icon />
            <span>{names[i]}</span>
          </button>
        </div>)}</nav>
    </aside>
 <main>
      <header>
        <div className="row">
          <button aria-label="Toggle sidebar" onClick={() => fold(!collapsed)}><PanelLeft /></button>
          <b>MiniGiggles</b>
        </div>
        <div className="row">{theme}
          <button aria-label="Notifications" onClick={() => navigate(18)}>
            <Bell />{config.notifications && notifications.data?.length || ''}</button>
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
            <button onClick={() => navigate(3)}>
              <FolderOpen />Scan folder</button>
            <Button disabled={busy} onClick={() => status.data?.selected ? syncPage('latest') : navigate(1)}>
              <RefreshCw />{status.data?.selected ? 'Sync latest' : 'Connect Facebook'}</Button>
          </div>
        </div>
 {!item && banner}{errors && <p role="alert">{errors.error?.message}</p>}
 {localQ.isPending || postQ.isPending ? <div className="skeleton">Loading library…</div> : <>
 {page === 0 && <Dashboard insights={snapshots.data || empty} owner={owner} zone={config.zone} posts={p} metrics={[...[2, 1, 5, 6, 4, 7, 8, 9, 14].map(i => [names[i], lists[i].length, i] as [string, number, number]), ['Scheduled Videos', scheduled.size, 13]]} go={navigate} />}
 {page === 1 && <section>
            <Connection run={run} status={status.data} />
            <hr />
            <div className="row">
 {['all', 'latest', 'stats'].map((mode, i) => <button disabled={busy || !status.data?.selected} key={mode} onClick={() => syncPage(mode)}>{['Sync all available', 'Sync latest', 'Refresh statistics'][i]}</button>)}{last?.next && <button onClick={() => syncPage(last.mode, true)}>Resume sync</button>}
 <label>Import archive<input disabled={busy} type="file" accept=".zip,.json,.csv" onChange={e => {
                  const f = e.target.files?.[0];
                  if (f) start('Importing archive', async () => (await importArchive(f, control.current, count)) + ' records imported');
                  e.target.value = '';
                }} />
              </label>
            </div>
 <p>{last?.count ?? 0} posts in last sync · {p.filter(v => v.views != null).length} of {p.length} have views · {p.filter(v => v.frames?.length).length} have visual evidence.</p>
            <small>{last?.partial ? 'Some Graph fields were denied. ' : ''}{Object.keys(last?.denied || {}).length ? 'Facebook refused ' + Object.entries(last?.denied || {}).map(([what, code]) => what + ' (error ' + code + ')').join(', ') + '. ' : ''}Published posts and archives may omit videos. Reel plays are reported separately. A missing match never proves a video was unpublished.</small>
          </section>}
 {page === 3 && <section>
            <h2>{folder?.name || fallback[0]?.webkitRelativePath.split('/')[0] || 'Choose a local folder'}</h2>
            <p>Select your original mobile videos. Only fingerprints, metadata and optional preview images are synchronized.</p>
            <div className="row">
 {'showDirectoryPicker' in window && <>
                <Button onClick={() => run(async () => {
                  const d = await (window as any).showDirectoryPicker();
                  choose(d);
                  setFiles([]);
                  await cached(owner + '/folder', d);
                }, 'Folder selected')}>Select folder</Button>
                <button onClick={() => run(async () => {
                  const d = await cached(owner + '/folder');
                  if (!d || (await d.requestPermission()) !== 'granted') throw Error('Choose the folder again.');
                  choose(d);
                  setFiles([]);
                }, 'Reconnected')}>Reconnect folder</button>
              </>}
 <label>Directory input<input type="file" multiple {...{
                  webkitdirectory: ''
                }} onChange={e => {
                  choose(undefined);
                  setFiles(Array.from(e.target.files || []));
                }} />
              </label>
 <Button disabled={busy || !folder && !fallback.length} onClick={() => start('Scanning folder', async () => {
                const name = folder?.name || fallback[0].webkitRelativePath.split('/')[0];
                const entries: [string, File | FileSystemFileHandle][] = folder ? await collect(folder, config.subfolders, control.current) : fallback.map(f => [f.webkitRelativePath.split('/').slice(1).join('/'), f] as [string, File]).filter(([path]) => media.test(path) && (config.subfolders || !path.includes('/')));
                await save('local_folders', name, {
                  name,
                  count: entries.length
                });
                const bad = await scan(entries, name, owner, locals, control.current, count, config.subfolders, config.thumbs);
                return entries.length + ' files checked · ' + bad + ' could not be decoded';
              })}>Scan / rescan</Button>
            </div>
            <p>Subfolders {config.subfolders ? 'included' : 'excluded'} · Use unique folder names. Select the same folder again to resume cached work.</p>
          </section>}
 {[4, 6].includes(page) && <section>Unmatched means unconfirmed. Incomplete Facebook coverage may hide an existing upload. Open a file for manual comparison.</section>}
 {page === 7 && groups.map((ids, i) => {
            const group = ids.map(id => allMap.get(id)).filter((v): v is Clip => !!v).sort((a, b) => (b.views ?? -1) - (a.views ?? -1));
            return <section key={i}>
            <h3>Group {i + 1}</h3>{group.map(v => <button key={v.id} onClick={() => open(v)}>{title(v)} · {v.views ?? '—'} views</button>)}{group[0]?.views != null && <p>Keep candidate by available views · {title(group[0])}</p>}</section>;
          })}
 {page === 10 && <section>
            <p>{marked.length} videos · {marked.length * 5} frames · up to {marked.length * (config.provider === 'Gemini' ? 1 : 2)} API calls</p>
            <Button disabled={busy || !marked.length} onClick={() => confirm('Send sampled frames and available audio to ' + config.provider + (config.provider !== 'Gemini' ? ' and OpenAI' : '') + ' for selected videos?') && start('Analyzing videos', async () => {
              let n = 0;
              for (const v of marked) {
                await checkpoint(control.current);
                await generate(v, owner, config, 'Generate SEO');
                count(++n, marked.length);
              }
            })}>Analyze selected</Button>
          </section>}
 {page === 11 && <Distribute owner={owner} items={marked} page={status.data?.pages?.find((v: any) => v.id === status.data.selected)?.name} enabled={!busy && !!status.data?.writes && !!status.data?.selected} c={config} jobs={jobs} drafts={drafts} start={fn => start('Distributing videos', () => fn(control.current))} />}
 {[11, 12, 13].includes(page) && <Queue jobs={jobs} history={history.data || empty} run={run} zone={config.zone} calendar={page === 13} open={id => open(allMap.get(id))} />}
 {lists[page] && <Library items={lists[page]} owner={owner} zone={config.zone} run={run} saved={search.data || empty} selected={selected} select={select} open={open} />}
 {[15, 16, 18].includes(page) && <section>{!log.data?.length && <p>No records yet.</p>}{[...(log.data || empty)].sort((a, b) => b.created_at.localeCompare(a.created_at)).map(r => <article key={r.id}>{r.data.message || r.data.title || r.id}
              <small>{new Date(r.created_at).toLocaleString()} · {r.data.record}</small>
            </article>)}</section>}
 {page === 17 && !settings.isPending && <Settings config={config} status={status.data} run={run} />}
 {item && <Review pageName={status.data?.pages?.find((p: any) => p.id === status.data?.selected)?.name || 'Select a Page'} item={item} posts={p} locals={l} owner={owner} links={links} config={config} versions={versions} jobs={jobs} run={run} close={() => open(undefined)} writes={!!status.data?.writes && !!status.data?.selected} busy={busy} banner={banner} />}
 </>}</div>
    </main>
  </div>;
}
