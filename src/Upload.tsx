import { useEffect, useRef, useState } from 'react';
import { CalendarClock, Film, Upload as Up, X } from 'lucide-react';
import { call, db, type Row } from './data';
import type { Settings } from './match';
import { localTime, nextSlot, toUTC } from './schedule';
import { stills } from './scanner';
import { stage } from './stage';
import { tagsOf, topics, topicsOf } from '../server/topics';
import type { Run } from './ui';
import { Badge } from './components/ui/badge';
import { Button } from './components/ui/button';
const minute = 60000;
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
export const digest = async (file: File) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()))].map(b => b.toString(16).padStart(2, '0')).join('');
export const moment = (at: string, zone: string) => new Date(at).toLocaleString('en-GB', { timeZone: zone, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
// Facebook already has the video and publishes it at this time, with this app closed.
export const waiting = (job?: Row) => job?.state === 'verify' && Date.parse(job.data.at) > Date.now();
export const pageName = (status: any): string | undefined => status?.pages?.find((p: any) => p.id === status.selected)?.name;
export const switchedOff = (status: any) => !pageName(status) ? 'Select a Facebook Page first.'
  : !status.writes ? 'Uploading is switched off on the server. In Vercel, set ENABLE_META_WRITES to true for Production, then redeploy.' : '';
// The chosen time as UTC, or undefined for now. Facebook takes 10 minutes to 29 days; the rest is room for the upload itself.
export function plan(due: string | undefined, zone: string) {
  if (due === undefined) return;
  if (!due) throw Error('Choose a date and time first.');
  const at = toUTC(due, zone), ahead = Date.parse(at) - Date.now();
  if (ahead < 20 * minute) throw Error('Choose a time at least 20 minutes from now.');
  if (ahead > 29 * 1440 * minute) throw Error('Facebook accepts a time up to 29 days from now.');
  return at;
}
export function When({ due, set, config, jobs }: { due?: string; set: (due?: string) => void; config: Settings; jobs: Row[] }) {
  const slot = () => {
    try {
      return localTime(new Date(nextSlot(config, jobs, Date.now() + 25 * minute)), config.zone);
    } catch {
      return '';
    }
  };
  return <fieldset className="when">
    <legend>When to publish</legend>
    <label><input type="radio" name="when" checked={due === undefined} onChange={() => set(undefined)} />Now</label>
    <label><input type="radio" name="when" checked={due !== undefined} onChange={() => set(slot())} />On a date and time</label>
    {due !== undefined && <div>
      <input type="datetime-local" aria-label="Date and time" value={due} min={localTime(new Date(Date.now() + 20 * minute), config.zone)} max={localTime(new Date(Date.now() + 29 * 1440 * minute), config.zone)} onChange={e => set(e.target.value)} />
      <small>{config.zone} time, up to 29 days ahead. Facebook publishes it by itself, so this app and your computer can be off.</small>
    </div>}
  </fieldset>;
}
// The app picks one of five frames; another one can be chosen.
export function Cover({ url, cover, set, status }: { url: string; cover: string; set: (image: string) => void; status: any }) {
  const [images, fill] = useState<string[]>();
  useEffect(() => {
    let current = true;
    fill(undefined);
    set('');
    if (url) stills(url).then(s => {
      if (!current) return;
      fill(s.images);
      set(s.images[s.best]);
    }, () => current && fill([]));
    return () => {
      current = false;
    };
  }, [url, set]);
  if (!url) return null;
  return <fieldset className="covers">
    <legend>Cover image</legend>
    {!images ? <small>Picking a cover…</small> : !images.length ? <small>No picture could be read from this file. Facebook will pick the cover.</small> : <>
      <div>{images.map((image, i) => <button type="button" key={i} aria-label={'Cover ' + (i + 1)} aria-pressed={image === cover} onClick={() => set(image)}><img src={image} alt="" /></button>)}</div>
      <small>{status?.granted?.includes('pages_manage_engagement') ? 'Picked automatically. Press another picture to change it.' : 'Picked automatically. Facebook asks for one more permission before it accepts a cover: press Allow commenting in Settings, Facebook Integration. Until then Facebook may use its own.'}</small>
    </>}
  </fieldset>;
}
// A topic is chosen by its hashtag, so it is part of the post and the website reads it from there.
export function TopicPick({ title, text, write, disabled }: { title: string; text: string; write: (text: string) => void; disabled?: boolean }) {
  const byTitle = topicsOf({ title, description: '' });
  return <fieldset className="topics">
    <legend>Pick a topic</legend>
    <div>{topics.map(topic => {
      const own = tagsOf(topic, text), fixed = !own.length && byTitle.includes(topic);
      return <button type="button" key={topic.slug} disabled={disabled || fixed} title={fixed ? 'Chosen by a word in the title' : '#' + topic.tag} aria-pressed={own.length > 0 || fixed} onClick={() => write(own.length
        ? text.split(/(#[\p{L}\p{N}_]+)/u).filter(part => !own.includes(part)).join('').replace(/ {2,}/g, ' ').trim()
        : (text.trimEnd() + ' #' + topic.tag).trimStart())}>{topic.name}</button>;
    })}</div>
    <small>Adds a hashtag, so the video shows on that topic page of the website. One or two are enough.</small>
  </fieldset>;
}
type Answer = { state?: string; message?: string };
// Facebook needs a little time, so ask a few times before giving up.
export async function follow(id: string, tell: (step: string) => void, first?: Answer) {
  let r = first;
  for (let i = 0; i < 8 && (!r || r.state === 'verify'); i++) {
    tell('Facebook is processing the video…');
    if (first) await wait(10000);
    r = await call('upload-check', { id });
    if (!first) break;
  }
  if (r?.state === 'published') return 'Published on Facebook' + (r.message?.includes('cover') ? '. ' + r.message.split('. ').slice(1).join('. ') : '');
  if (r?.state === 'verify') return 'Facebook is still processing the video. Press Check Facebook again in a few minutes.';
  throw Error(r?.message || 'Upload could not be confirmed.');
}
export async function sendVideo(v: { owner: string; file: File; hash: string; title: string; text: string; again: boolean; at?: string; cover: string; zone: string }, tell: (step: string) => void) {
  const id = crypto.randomUUID(), title = v.title.trim();
  try {
    await stage(v.owner + '/' + id, v.file, tell, new AbortController().signal);
    tell(v.at ? 'Giving the video to Facebook…' : 'Sending to Facebook…');
    const r: Answer = await call('upload', { id, hash: v.hash, size: v.file.size, name: v.file.name.slice(0, 300), title, description: [title, v.text.trim()].filter(Boolean).join('\n\n'), again: v.again, at: v.at, cover: v.cover || undefined, confirmed: true });
    if (v.at && r.state === 'verify') return 'Scheduled. Facebook will publish it on ' + moment(v.at, v.zone) + '.';
    return await follow(id, tell, r);
  } finally {
    tell('');
  }
}
export function JobActions({ job, run, busy, tell }: { job: Row; run: Run; busy: boolean; tell: (step: string) => void }) {
  if (waiting(job)) return <div className="row">
    <button disabled={busy} onClick={() => confirm('Cancel this scheduled video?\n\n' + job.data.title + '\n\nIt will be removed from Facebook and not published. Your own file stays on your computer.') && run(() => call('upload-cancel', { id: job.id, confirmed: true }), 'Schedule cancelled')}>Cancel schedule</button>
  </div>;
  return <div className="row">
    <button disabled={busy} onClick={() => run(() => follow(job.id, tell).finally(() => tell('')))}>Check Facebook again</button>
    {job.state === 'uncertain' && <button disabled={busy} onClick={() => confirm('Did you look at your Facebook Page, and the video is not there? The file can then be uploaded again.') && run(() => call('upload-release', { id: job.id, confirmed: true }), 'You can upload it again')}>It is not on Facebook</button>}
  </div>;
}
type Shared = { owner: string; status: any; config: Settings; jobs: Row[]; run: Run; busy: boolean; banner: React.ReactNode };
export default function Upload(p: Shared) {
  const [adding, add] = useState(false),
    [step, tell] = useState('');
  const open = p.jobs.filter(j => ['sending', 'verify', 'checking', 'uncertain'].includes(j.state!)).sort((a, b) => String(a.data.at || a.created_at).localeCompare(String(b.data.at || b.created_at)));
  return <section>
    <div className="row between">
      <div><h2>Upload from PC</h2><small>Pick a video on this computer and publish it now or at a time you choose.</small></div>
      <Button onClick={() => add(true)}><Up />Upload from PC</Button>
    </div>
    {open.length > 0 && <>
      <h3 className="row"><CalendarClock />Scheduled and in progress</h3>
      {step && <p role="status">{step}</p>}
      <ul className="log uploads">{open.map(j => <li key={j.id}>
        <span><b dir="auto">{j.data.title}</b><small>{waiting(j) ? 'Facebook publishes it ' + moment(j.data.at, p.config.zone) + ' (' + p.config.zone + ')' : j.data.message || 'Being sent to Facebook'}</small></span>
        <Badge tone={waiting(j) ? 'good' : j.state === 'uncertain' ? 'warn' : 'muted'}>{waiting(j) ? 'Scheduled' : j.state === 'uncertain' ? 'Not confirmed' : 'Uploading'}</Badge>
        {j.state !== 'sending' && <JobActions job={j} run={p.run} busy={p.busy} tell={tell} />}
      </li>)}</ul>
    </>}
    {adding && <Form {...p} close={() => add(false)} />}
  </section>;
}
// Looks in earlier uploads, the Upload Report and the decisions made there.
async function seen(hash: string, jobs: Row[]) {
  if (jobs.some(j => j.state === 'published' && j.data.hash === hash)) return true;
  const { data, error } = await db.from('video_fingerprints').select('id,data').or('id.like.report:*,id.eq.choice:' + hash);
  if (error) throw error;
  const choice = data.find(r => r.id === 'choice:' + hash);
  if (choice) return !!choice.data.same;
  return data.some(r => r.data.items?.some((i: { sha: string; result: string }) => i.sha === hash && i.result === 'uploaded'));
}
function Form({ owner, status, config, jobs, run, busy, banner, close }: Shared & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [file, pick] = useState<File>(),
    [url, show] = useState(''),
    [size, measure] = useState<{ seconds: number; width: number; height: number }>(),
    [unreadable, fault] = useState(false),
    [name, rename] = useState(''),
    [text, write] = useState('#MiniGiggles'),
    [due, set] = useState<string>(),
    [cover, choose] = useState(''),
    [step, tell] = useState(''),
    [over, hover] = useState(false);
  useEffect(() => dialog.current?.showModal(), []);
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);
  const page = pageName(status);
  const take = (f?: File) => {
    if (!f) return;
    pick(f);
    measure(undefined);
    fault(false);
    show(URL.createObjectURL(f));
  };
  // Facebook's own rules for a Reel. Checking here saves a long upload that it would refuse.
  const wrong = !size ? '' : size.seconds < 3 || size.seconds > 90.5 ? 'Facebook accepts Reels of 3 to 90 seconds. This video is ' + Math.round(size.seconds) + ' seconds.'
    : Math.min(size.width, size.height) < 540 ? 'Facebook needs at least 540 × 960 pixels. This video is ' + size.width + ' × ' + size.height + '.' : '';
  const locked = switchedOff(status) || (!file ? 'Choose a video first.' : wrong || (!size && !unreadable ? 'Reading the video…' : !name.trim() ? 'Write a title first.' : ''));
  const upload = () => run(async () => {
    const at = plan(due, config.zone);
    tell('Checking the file…');
    try {
      const hash = await digest(file!), again = await seen(hash, jobs);
      if (!confirm((again ? 'This video is already on Facebook. Uploading it again makes a second post with no likes or views, and repeated videos may reach fewer people.\n\n' : '') + (at ? 'Schedule ' : 'Publish ') + file!.name + ' as a Reel on ' + page + (at ? ' for ' + moment(at, config.zone) + ' (' + config.zone + ')?' : ' now?') + '\n\n' + name.trim())) return 'Nothing was uploaded';
      const done = await sendVideo({ owner, file: file!, hash, title: name, text, again, at, cover, zone: config.zone }, tell);
      close();
      return done;
    } finally {
      tell('');
    }
  });
  return <dialog ref={dialog} className="uploader" aria-labelledby="uploader" onCancel={e => {
    e.preventDefault();
    if (!step) close();
  }}>
    <header>
      <div><h2 id="uploader">Upload a video</h2><small>It goes to {page ? 'the Facebook Page ' + page : 'your Facebook Page'}, and then shows on the website by itself.</small></div>
      <button aria-label="Close" disabled={!!step} onClick={close}><X /></button>
    </header>
    <div className="uploader-body">
      {banner}
      <div className="uploader-film">
        {url
          ? <video controls loop playsInline src={url} onLoadedMetadata={e => measure({ seconds: e.currentTarget.duration, width: e.currentTarget.videoWidth, height: e.currentTarget.videoHeight })} onError={() => fault(true)} />
          : null}
        <label className={(url ? 'again' : 'drop') + (over ? ' over' : '')} onDragOver={e => {
          e.preventDefault();
          hover(true);
        }} onDragLeave={() => hover(false)} onDrop={e => {
          e.preventDefault();
          hover(false);
          const f = e.dataTransfer.files[0];
          if (!step && f && /^video\//.test(f.type)) take(f);
        }}>
          {url ? 'Choose another video' : <><Film /><b>Choose a video</b><small>or drop it here. MP4 or MOV, upright, 3 to 90 seconds.</small></>}
          <input type="file" disabled={!!step} accept="video/mp4,video/quicktime,video/webm,.m4v" onChange={e => take(e.target.files?.[0])} />
        </label>
        {file && <small className="about"><b>{file.name}</b>{(file.size / 1048576).toFixed(1)} MB{size && ' · ' + Math.round(size.seconds) + 's · ' + size.width + ' × ' + size.height}</small>}
        {unreadable && <small>This browser cannot play the file, so its length and size were not checked. Facebook will check them.</small>}
      </div>
      <div className="uploader-text">
        <label>Title<input dir="auto" maxLength={200} placeholder="What happens in the video?" value={name} disabled={!!step} onChange={e => rename(e.target.value)} /></label>
        <label>Description and tags<textarea dir="auto" rows={3} maxLength={4500} value={text} disabled={!!step} onChange={e => write(e.target.value)} /></label>
        <TopicPick title={name} text={text} write={write} disabled={!!step} />
        <Cover url={url} cover={cover} set={choose} status={status} />
        <When due={due} set={set} config={config} jobs={jobs} />
      </div>
    </div>
    <footer>
      <p role="status">{step || locked}</p>
      <button disabled={!!step} onClick={close}>Cancel</button>
      <Button disabled={busy || !!locked} onClick={upload}><Up />{due === undefined ? 'Upload to Facebook' : 'Schedule on Facebook'}</Button>
    </footer>
  </dialog>;
}
