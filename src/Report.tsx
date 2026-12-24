import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { Film, FolderOpen, Search, X } from 'lucide-react';
import Upload, { Cover, digest, JobActions, moment, pageName, plan, sendVideo, switchedOff, TopicPick, waiting, When } from './Upload';
import { call, db, remove, save, useRows, type Row } from './data';
import { download, toCsv } from './export';
import type { Clip, Settings } from './match';
import { cached, type Directory } from './scanner';
import { date, fmt, title, type Run } from './ui';
import { Badge } from './components/ui/badge';
import { Button } from './components/ui/button';
import { MenuItem, MoreMenu } from './components/ui/dropdown-menu';
// The comparison with Facebook is made on the computer that holds the videos and stored here:
// report:N holds the files, pics:N their small pictures, choice:HASH what the person decided.
const table = 'video_fingerprints';
type Item = { sha: string; files: string[]; size: number; dur: number; ai: boolean; result: 'uploaded' | 'check' | 'new'; post?: string; score: number; pics: number };
type State = 'new' | 'check' | 'uploaded' | 'scheduled' | 'sending' | 'unsure';
const labels: Record<State, string> = { new: 'Not uploaded', check: 'Please check', uploaded: 'Already uploaded', scheduled: 'Scheduled', sending: 'Uploading', unsure: 'Upload not confirmed' };
type Line = Item & { state: State; name: string; folder: string; job?: Row; choice?: { same: boolean; post?: string }; match?: Clip };
const ranges: Record<string, [string, number, number]> = { low: ['Under 100 views', 0, 100], some: ['100 to 999 views', 100, 1000], good: ['1,000 to 9,999 views', 1000, 10000], top: ['10,000 views or more', 10000, Infinity] };
const tones: Record<State, '' | 'good' | 'warn' | 'muted'> = { new: '', check: 'warn', uploaded: 'good', scheduled: 'good', sending: 'muted', unsure: 'warn' };
const size = 25;
async function read(like: string) {
  const { data, error } = await db.from(table).select('id,data').like('id', like);
  if (error) throw error;
  return data as Row[];
}
async function open(folder: Directory | undefined, item: Item) {
  if (!folder) throw Error('Choose the videos folder first.');
  if (await folder.requestPermission() !== 'granted') throw Error('Folder access denied');
  for (const path of item.files) try {
    let dir: FileSystemDirectoryHandle = folder;
    const parts = path.split('/');
    for (const p of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(p);
    const file = await (await dir.getFileHandle(parts.at(-1)!)).getFile();
    if (await digest(file) === item.sha) return file;
  } catch {/* Try the next copy. */}
  throw Error('This video was not found. Choose the folder that contains Download and Movies.');
}
export default function Report({ config, edit, posts, owner, status, run, busy, banner }: { config: Settings; edit: (post: Clip) => void; posts: Clip[]; owner: string; status: any; run: Run; busy: boolean; banner: React.ReactNode }) {
  const report = useQuery({ queryKey: [table, 'report'], queryFn: () => read('report:%'), staleTime: 300000 }),
    choices = useQuery({ queryKey: [table, 'choice'], queryFn: () => read('choice:%') }),
    jobs = useRows('upload_queue');
  const [show, filter] = useState<State | 'all'>('all'),
    [kind, only] = useState('all'),
    [range, reach] = useState(''),
    [order, sort] = useState(''),
    [query, search] = useState(''),
    [page, turn] = useState(0),
    [sha, view] = useState(''),
    [folder, choose] = useState<Directory>();
  useEffect(() => {
    cached(owner + '/report-folder').then(choose, () => {});
  }, [owner]);
  const lines = useMemo(() => {
    const byPost = new Map(posts.map(p => [p.id, p])),
      picked = new Map((choices.data || []).map(r => [r.id.slice(7), r.data as Line['choice']]));
    const latest = new Map<string, Row>();
    for (const j of [...(jobs.data || [])].sort((a, b) => a.created_at.localeCompare(b.created_at))) if (j.state !== 'cancelled') latest.set(j.data.hash, j);
    return (report.data || []).flatMap(r => r.data.items as Item[]).map((i): Line => {
      const job = latest.get(i.sha),
        choice = picked.get(i.sha);
      const post = job?.data.post || (choice && !choice.same ? undefined : choice?.post || i.post);
      const found: State = job?.state === 'published' ? 'uploaded' : job?.state === 'uncertain' ? 'unsure' : waiting(job) ? 'scheduled' : job && job.state !== 'failed' ? 'sending' : choice ? choice.same ? 'uploaded' : 'new' : i.result;
      // A post that was deleted from Facebook leaves its file ready to upload again.
      const state = found === 'uploaded' && post && !byPost.has(post) ? 'new' : found;
      return { ...i, state, job, choice, match: byPost.get(post), name: i.files[0].split('/').at(-1)!, folder: i.files[0].split('/').slice(0, -1).join('/') };
    }).sort((a, b) => a.state === 'check' && b.state === 'check' ? b.score - a.score : a.name.localeCompare(b.name));
  }, [report.data, choices.data, jobs.data, posts]);
  const count = (s: State) => lines.filter(l => l.state === s).length;
  const views = (l: Line) => l.match?.views;
  const within = (l: Line) => !range || views(l) != null && views(l)! >= ranges[range][1] && views(l)! < ranges[range][2];
  const found = lines.filter(l => within(l) && (show === 'all' || l.state === show) && (kind === 'all' || l.ai === (kind === 'ai')) && l.files.join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  // Files without a view count always come last.
  const shown = !order ? found : [...found].sort((a, b) => views(a) == null || views(b) == null ? Number(views(a) == null) - Number(views(b) == null) : (views(a)! - views(b)!) * (order === 'most' ? -1 : 1));
  const pages = Math.max(1, Math.ceil(shown.length / size)),
    at = Math.min(page, pages - 1),
    slice = shown.slice(at * size, at * size + size);
  const chunks = useQueries({
    queries: [...new Set([...slice, ...lines.filter(l => l.sha === sha)].map(l => l.pics))].map(n => ({ queryKey: ['report-pics', n], queryFn: async () => (await read('pics:' + n))[0]?.data.pics as Record<string, string>, staleTime: Infinity }))
  });
  const pics: Record<string, string> = Object.assign({}, ...chunks.map(c => c.data));
  const error = report.error || choices.error || jobs.error;
  const current = lines.find(l => l.sha === sha);
  if (report.isPending) return <section><p>Loading report…</p></section>;
  const uploader = <Upload owner={owner} status={status} config={config} jobs={jobs.data || []} run={run} busy={busy} banner={banner} />;
  if (!lines.length) return <>{uploader}<section>{error ? <p role="alert">{error.message}</p> : <p>No report yet. The videos folder has to be compared with Facebook first.</p>}</section></>;
  const made = report.data?.[0]?.data.made;
  return <>
    {uploader}
    <section>
      <div className="stats">{(['all', 'uploaded', 'new', 'check'] as const).map(s => <button key={s} aria-pressed={show === s} className={show === s ? 'active' : ''} onClick={() => {
        filter(s);
        turn(0);
      }}>{s === 'all' ? 'All files' : labels[s]}<strong>{s === 'all' ? lines.length : count(s)}</strong></button>)}</div>
      <p>{lines.length.toLocaleString()} different videos in {lines.reduce((n, l) => n + l.files.length, 0).toLocaleString()} files from Download and Movies, compared by picture with your MiniGiggles videos on {date(made)}. Identical copies share one row. Look at a video before you upload it. Only the cover of each Facebook video is compared, so a clip used later inside a longer video can still be listed as not uploaded.</p>
      <div className="row">
        <button disabled={busy || !('showDirectoryPicker' in window)} onClick={() => run(async () => {
          const f = await (window as any).showDirectoryPicker({ id: 'report' }) as Directory;
          await f.getDirectoryHandle('Download').catch(() => {
            throw Error('Choose the folder that contains Download and Movies.');
          });
          await cached(owner + '/report-folder', f);
          choose(f);
        }, 'Folder ready')}><FolderOpen />{folder ? 'Folder: ' + folder.name : 'Choose videos folder'}</button>
        <small>{'showDirectoryPicker' in window ? folder ? 'Used only to open the video you pick.' : 'Needed to play or upload a video. Choose J:\\ai videos.' : 'Use Chrome or Edge on a computer to play or upload videos.'}</small>
      </div>
    </section>
    <section className="library report">
      {error && <p role="alert">{error.message}</p>}
      <div className="row">
        <div className="search"><Search /><input placeholder="Search file names" aria-label="Search file names" value={query} onChange={e => {
          search(e.target.value);
          turn(0);
        }} /></div>
        <select aria-label="Result" value={show} onChange={e => {
          filter(e.target.value as State);
          turn(0);
        }}><option value="all">All files ({lines.length})</option>{Object.entries(labels).map(([k, name]) => <option key={k} value={k}>{name} ({count(k as State)})</option>)}</select>
        <select aria-label="Type" value={kind} onChange={e => {
          only(e.target.value);
          turn(0);
        }}><option value="all">All types</option><option value="ai">AI marker found</option><option value="other">No AI marker</option></select>
        <select aria-label="Views" value={range} onChange={e => {
          reach(e.target.value);
          turn(0);
        }}><option value="">Any views</option>{Object.entries(ranges).map(([k, [name]]) => <option key={k} value={k}>{name}</option>)}</select>
        <select aria-label="Order" value={order} onChange={e => {
          sort(e.target.value);
          turn(0);
        }}><option value="">Usual order</option><option value="most">Most views first</option><option value="least">Fewest views first</option></select>
        <button onClick={() => run(async () => download('upload-report.csv', toCsv([['File', 'Folder', 'Other copies', 'Seconds', 'AI marker', 'Result', 'Picture match %', 'Views', 'Facebook video', 'Facebook link'], ...shown.map(l => [l.name, l.folder, l.files.slice(1).join(' | '), l.dur, l.ai ? 'Yes' : 'No', labels[l.state], l.score, l.match?.views ?? '', l.match ? title(l.match) : '', l.match?.url || ''])])), 'Report downloaded')}>Download CSV</button>
      </div>
      {!slice.length ? <div className="empty"><Search /><h3>No files here</h3><p>Change the search or the filters.</p></div> : <div className="scroll frame"><table>
        <thead><tr>{['File', 'Facebook match', 'Views', 'Result', ''].map((h, i) => <th key={i} className={h === 'Views' ? 'num' : undefined}>{h}</th>)}</tr></thead>
        <tbody>{slice.map(l => <tr key={l.sha}>
          <td><button className="video" onClick={() => view(l.sha)}>
            <Picture src={pics[l.sha]} />
            <div><b title={l.name}>{l.name}</b><small>{l.folder} · {l.dur}s · {(l.size / 1048576).toFixed(1)} MB{l.files.length > 1 && ' · ' + l.files.length + ' copies'}</small><small>{l.ai ? 'AI marker found' : 'No AI marker'}</small></div>
          </button></td>
          <td>{l.match ? <a className="video row" href={l.match.url} target="_blank" rel="noreferrer"><Picture src={l.match.thumb} /><div><b>{title(l.match)}</b><small>{l.choice || l.job ? '' : l.score + '% picture match · '}{date(l.match.published)}</small></div></a> : '—'}</td>
          <td className={views(l) == null ? 'num none' : 'num'}>{fmt(views(l))}</td>
          <td><Badge tone={tones[l.state]}>{labels[l.state]}</Badge></td>
          <td className="actions"><div>
            {l.state === 'uploaded' ? <>
              {l.match && <button onClick={() => edit(l.match!)}>Edit title and tags</button>}
              <MoreMenu label={'More for ' + l.name}>
                <MenuItem onSelect={() => view(l.sha)}>Upload again</MenuItem>
                {l.match && <MenuItem danger onSelect={() => view(l.sha)}>Delete</MenuItem>}
              </MoreMenu>
            </> : <button onClick={() => view(l.sha)}>{l.state === 'new' ? 'Upload' : l.state === 'scheduled' ? 'View' : 'Check'}</button>}
          </div></td>
        </tr>)}</tbody>
      </table></div>}
      <nav className="pager" aria-label="Report pages">
        <button disabled={!at} onClick={() => turn(at - 1)}>‹ Previous</button>
        <span>Page {at + 1} of {pages}</span>
        <button disabled={at + 1 >= pages} onClick={() => turn(at + 1)}>Next ›</button>
      </nav>
      <small className="pager-note">{shown.length.toLocaleString()} files</small>
    </section>
    {current && <Details key={sha} config={config} jobs={jobs.data || []} line={current} picture={pics[sha]} folder={folder} owner={owner} status={status} run={run} busy={busy} banner={banner} close={() => view('')} />}
  </>;
}
function Picture({ src }: { src?: string }) {
  return src ? <img className="thumb" loading="lazy" referrerPolicy="no-referrer" src={src} alt="" /> : <span className="thumb"><Film /></span>;
}
function Details({ config, jobs, line: l, picture, folder, owner, status, run, busy, banner, close }: { config: Settings; jobs: Row[]; line: Line; picture?: string; folder?: Directory; owner: string; status: any; run: Run; busy: boolean; banner: React.ReactNode; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [url, play] = useState(''),
    [step, tell] = useState(''),
    [due, set] = useState<string>(),
    [cover, pickCover] = useState('');
  const again = l.state === 'uploaded';
  const [name, rename] = useState(l.match && again ? title(l.match) : ''),
    [text, write] = useState(l.match && again ? (l.match.description || '').split('\n').slice(1).join('\n').trim() : '#MiniGiggles');
  useEffect(() => dialog.current?.showModal(), []);
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);
  const page = pageName(status);
  const locked = switchedOff(status) || (!folder ? 'Choose the videos folder first.'
        : !url ? 'Play the video first, to be sure it is the right one.'
          : !name.trim() ? 'Write a title first.' : '');
  const decide = (same: boolean) => run(() => save(table, 'choice:' + l.sha, { kind: 'choice', same, post: same ? l.post : undefined }), 'Saved');
  const upload = () => run(async () => {
    const at = plan(due, config.zone);
    if (!confirm((again ? 'This video is already on Facebook. Uploading it again makes a second post with no likes or views, and repeated videos may reach fewer people.\n\n' : '') + (at ? 'Schedule ' : 'Publish ') + l.name + ' as a Reel on ' + page + (at ? ' for ' + moment(at, config.zone) + ' (' + config.zone + ')?' : ' now?') + '\n\n' + name.trim())) return 'Nothing was uploaded';
    return sendVideo({ owner, file: await open(folder, l), hash: l.sha, title: name, text, again: again || l.job?.state === 'published', at, cover, zone: config.zone }, tell);
  });
  const kept = !l.match || !again ? '' : !status?.writes ? 'Deleting is switched off on the server, like uploading.'
    : l.match.protected ? 'This video is protected, so it cannot be deleted here.'
      : l.match.source !== 'Graph' ? 'This post came from an imported archive, so it cannot be deleted here.'
        : !url ? 'To delete the post, play your own file first, so you know you still have it.' : '';
  const erase = () => prompt('Delete this post from Facebook for good?\n\n' + title(l.match!) + '\n' + fmt(l.match!.views) + ' views will be lost with its likes and comments. Your file on this computer stays.\n\nType DELETE to confirm.') === 'DELETE' && run(async () => {
    await call('delete', { id: l.match!.id, confirm: l.match!.id });
    close();
  }, 'Post deleted from Facebook. The file is now under Not uploaded.');
  return <dialog ref={dialog} onCancel={close}>
    <div className="row between"><h2>{labels[l.state]}</h2><button aria-label="Close" onClick={close}><X /></button></div>
    {banner}
    <div className="pair">
      <article>
        <h3>Your file</h3>
        {url ? <video controls autoPlay src={url} /> : <Picture src={picture} />}
        <button disabled={busy || !folder} onClick={() => run(async () => play(URL.createObjectURL(await open(folder, l))), 'Video opened')}>Play video</button>
        {!folder && <small>Close this and choose the videos folder first.</small>}
        {l.files.map(f => <small key={f}>{f}</small>)}
      </article>
      <article>
        <h3>On Facebook</h3>
        {l.match ? <>
          <Picture src={l.match.thumb} />
          <b dir="auto">{title(l.match)}</b>
          <small>{fmt(l.match.views)} views · {date(l.match.published)}{!l.choice && !l.job && ' · ' + l.score + '% picture match'}</small>
          <a href={l.match.url} target="_blank" rel="noreferrer">Open post ↗</a>
        </> : <p>No matching video found on your Page.</p>}
        <div className="row">
          {(l.state === 'check' || l.state === 'new' && !l.choice) && <button disabled={busy} onClick={() => decide(true)}>{l.state === 'check' ? 'Same video' : 'It is already on Facebook'}</button>}
          {!l.choice && !l.job && l.match && <button disabled={busy} onClick={() => decide(false)}>Different video</button>}
          {l.choice && !l.job && <button disabled={busy} onClick={() => run(() => remove(table, 'choice:' + l.sha), 'Decision removed')}>Undo my decision</button>}
          {again && l.match && <Button variant="destructive" disabled={busy || !!kept} onClick={erase}>Delete from Facebook</Button>}
        </div>
        {kept && <small>{kept}</small>}
      </article>
    </div>
    {l.job?.data.message && l.job.state !== 'published' && <p role="status">{l.job.data.message}</p>}
    {step && <p role="status">{step}</p>}
    {l.state === 'scheduled' && <p>Facebook publishes it {moment(l.job!.data.at, config.zone)} ({config.zone}).</p>}
    {['sending', 'unsure', 'scheduled'].includes(l.state) ? <JobActions job={l.job!} run={run} busy={busy} tell={tell} /> : l.state === 'check' ? <p>Decide first: is it the same video or a different one?</p> : <article>
      <h3>{again ? 'Upload again' : 'Upload to ' + (page || 'Facebook')}</h3>
      <label>Title<input dir="auto" maxLength={200} value={name} onChange={e => rename(e.target.value)} /></label>
      <label>Description and tags<textarea dir="auto" rows={3} maxLength={4500} value={text} onChange={e => write(e.target.value)} /></label>
      <TopicPick title={name} text={text} write={write} />
      <Cover url={url} cover={cover} set={pickCover} status={status} />
      <When due={due} set={set} config={config} jobs={jobs} />
      <Button disabled={busy || !!locked} onClick={upload}>{due !== undefined ? 'Schedule on Facebook' : again ? 'Upload again as a new post' : 'Upload to Facebook'}</Button>
      {locked && <small role="status">{locked}</small>}
    </article>}
  </dialog>;
}
