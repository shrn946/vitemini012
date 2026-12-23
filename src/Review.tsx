import { useEffect, useState, useRef } from 'react';
import { X, Copy } from 'lucide-react';
import { stage } from './stage';
import { call, save, remove, type Row } from './data';
import { getFile, inspect } from './scanner';
import { wav } from './audio';
import { type Clip, type Settings, type Link, compare, performanceRule, similarity } from './match';
import { title, Thumb, fmt, type Run } from './ui';
import { Button } from './components/ui/button';
import { bestHour } from './Dashboard';
import { rewrite, suggestion } from './suggest';
export async function generate(local: Clip, owner: string, c: Settings, task: string, previous = {}) {
  const file = await getFile(local.id, owner);
  const info = await inspect(file, true);
  if (info.hash !== local.hash) throw Error('File changed. Rescan the folder.');
  const audio = await wav(file);
  return call('ai', {
    id: local.id,
    images: info.images,
    audio,
    task,
    previous: JSON.stringify(previous).slice(0, 10000),
    provider: c.provider,
    model: c.model,
    language: c.language
  });
}
import { localTime, nextSlot, toUTC } from './schedule';
type Props = {
  pageName: string;
  banner: React.ReactNode;
  item: Clip;
  posts: Clip[];
  locals: Clip[];
  owner: string;
  links: Link[];
  config: Settings;
  versions: Row[];
  jobs: Row[];
  run: Run;
  close: () => void;
  talk: (to: string) => void;
  writes: boolean;
  busy: boolean;
};
export default function Review({
  pageName,
  banner,
  item,
  posts,
  locals,
  owner,
  links,
  config: c,
  versions,
  jobs,
  run,
  close,
  talk,
  writes,
  busy
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [lid, setLocal] = useState<string>(item.folder ? item.id : links.find(l => l.post === item.id && l.status === 'confirmed')?.local || '');
  const [pid, setPost] = useState<string>(item.folder ? item.match || '' : item.id);
  const local = locals.find(v => v.id === lid),
    post = posts.find(v => v.id === pid);
  const history = versions.filter(r => r.data.local === lid).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const [draft, edit] = useState<Record<string, any>>(history[0]?.data || {}),
    [url, preview] = useState(''),
    [images, frames] = useState<string[]>([]);
  const [kind, format] = useState('Reel'),
    [due, time] = useState(''),
    [replacement, replace] = useState(!!item.uploaded && !!item.folder);
  const [upload, setUpload] = useState<AbortController>();
  const [text, type] = useState(post?.description || '');
  const [progress, staged] = useState('');
  const [idea, suggest] = useState<[string, string]>();
  const link = links.find(l => l.local === lid && l.post === pid);
  const evidence = local && post ? compare(local, post, c) : null;
  const best = bestHour(posts, c.zone);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  useEffect(() => type(post?.description || ''), [pid, post?.description]);
  useEffect(() => {
    let current = true;
    suggest(undefined);
    suggestion(pid).then(s => current && suggest(s), () => {});
    return () => {
      current = false;
    };
  }, [pid]);
  // Say why "Save to Facebook" cannot be pressed.
  const locked = !post ? '' : pageName === 'Select a Page' ? 'Select a Facebook Page first.'
    : !writes ? 'Editing is switched off on the server. In Vercel, set ENABLE_META_WRITES to true for Production, then redeploy.'
      : post.source !== 'Graph' ? 'This post came from an imported archive, so it cannot be edited here.'
        : busy ? 'Wait for the current task to finish.'
          : !text.trim() ? 'Write some text first.'
            : text === (post.description || '') ? 'Change the text or press Use suggestion first.' : '';
  const better = idea && post ? rewrite(post.description || '', ...idea) : '';
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);
  const refresh = async () => {
    const file = await getFile(lid, owner),
      meta = await inspect(file);
    if (meta.hash !== local?.hash) throw Error('File changed. Rescan first.');
    preview(URL.createObjectURL(file));
    frames(meta.images);
  };
  const protect = (v: Clip) => <button onClick={() => run(() => v.protected ? remove('protected_videos', v.id) : save('protected_videos', v.id, {}))}>{v.protected ? 'Remove manual protection' : 'Protect'}</button>;
  const decision = (status: string) => run(() => save('video_matches', lid + ':' + pid, {
    local: lid,
    post: pid,
    status
  }));
  const message = [draft.title, draft.description, draft.hashtags].filter(Boolean).join('\n');
  async function publish() {
    if (local?.uploaded && !replacement) throw Error('Confirmed upload. Use the re-upload workflow.');
    if (!local || !draft.title || local.missing) throw Error('Choose a playable local video and title.');
    const file = await getFile(lid, owner);
    const meta = await inspect(file);
    if (meta.hash !== local.hash) throw Error('Original file changed. Rescan first.');
    const date = due ? toUTC(due, c.zone) : new Date().toISOString();
    if (!confirm('Stage ' + file.name + ' to ' + pageName + ' and publish as ' + kind + ' at ' + new Date(date).toLocaleString() + '? Existing engagement cannot transfer. The original will remain on Facebook.')) return;
    const id = crypto.randomUUID(),
      path = owner + '/' + id;
    staged('Staging file…');
    const controller = new AbortController();
    setUpload(controller);
    try {
      await stage(path, file, staged, controller.signal);
    } catch (e) {
      staged('');
      throw e;
    } finally {
      setUpload(undefined);
    }
    staged('Verifying file…');
    await call('enqueue', {
      id,
      local: lid,
      original: replacement ? pid : undefined,
      version: history.find(r => r.data.model)?.id,
      kind,
      due: date,
      hash: meta.hash,
      title: draft.title,
      description: [draft.description, draft.hashtags].filter(Boolean).join('\n'),
      confirmed: true
    });
    staged('Queued');
  }
  return <dialog ref={dialog} onCancel={close}>
    <div className="row between">
      <h2>Video review</h2>
      <button disabled={!!upload} aria-label="Close" onClick={close}><X /></button>
    </div>
 {banner}
    <div className={locals.length ? 'pair' : undefined}>
      {locals.length > 0 && <article>
        <h3>Local original</h3>
        <select aria-label="Local video" value={lid} onChange={e => {
          setLocal(e.target.value);
          preview('');
          frames([]);
          edit(versions.filter(r => r.data.local === e.target.value).sort((a, b) => b.created_at.localeCompare(a.created_at))[0]?.data || {});
        }}>
          <option value="">Select a file</option>{locals.map(v => <option key={v.id} value={v.id}>{v.path}</option>)}</select>
 {local && <>
          <h4>{local.name}</h4>{url ? <video controls src={url} /> : <Thumb v={local} />}
          <p>{fmt(local.duration)}s · {local.width} × {local.height} · {fmt(local.size / 1048576)} MB</p>
          <small>{local.path} · {new Date(local.modified).toLocaleString()}</small>
          <div className="row">
            <button disabled={busy} onClick={() => run(refresh, 'File verified')}>Preview & compare again</button>{protect(local)}</div>
          <div className="frames">{images.map((i, n) => <img key={n} src={i} />)}</div>
        </>}</article>}
 <article>
        <h3>Facebook post</h3>
        <select aria-label="Facebook post" value={pid} onChange={e => setPost(e.target.value)}>
          <option value="">Select a post</option>{posts.map(v => <option key={v.id} value={v.id}>{title(v)}</option>)}</select>
 {post && <>
          <h4>{title(post)}</h4>
          <Thumb v={post} />
          <label>Post text (title and tags)
            <textarea rows={5} value={text} onChange={e => type(e.target.value)} />
          </label>
          {idea && better !== post.description && <div className="suggestion">
            <small>Suggested title and tags</small>
            <strong dir="auto">{idea[0]}</strong>
            <p>{idea[1]}</p>
            <div className="row">
              <button disabled={text === better} onClick={() => type(better)}>{text === better ? 'Suggestion added above' : 'Use suggestion'}</button>
              {text !== (post.description || '') && <button onClick={() => type(post.description || '')}>Undo</button>}
              <button onClick={() => run(() => navigator.clipboard.writeText(better), 'Copied')}><Copy />Copy</button>
            </div>
            <small>Nothing changes on Facebook until you press Save to Facebook.</small>
          </div>}
          <button disabled={!!locked} onClick={() => confirm('Replace the text of this Facebook post?') && run(() => call('edit', {
            id: pid,
            message: text,
            confirm: pid
          }), 'Post updated')}>Save to Facebook</button>
          {locked && <small role="status">{locked}</small>}
          <small>{fmt(post.duration)}s · {fmt(post.views)} views · {fmt(post.plays)} Reel plays · {fmt(post.reach)} reach · {fmt(post.watch)} ms watched</small>
          <p>{performanceRule(post, c)}</p>
          <div className="row">{post.url && <a href={post.url} target="_blank" rel="noreferrer">Open post ↗</a>}{post.source === 'Graph' && <button onClick={() => talk('post:' + post.id)}>Comments</button>}{protect(post)}</div>
        </>}</article>
    </div>
 {evidence && <article>
      <h3>{evidence.score}% · {evidence.label}</h3>{local?.frames && post?.frames && <div className="row">{local.frames.map((f, i) => <small key={i}>{(i * 2 + 1) * 10}% through · {Math.round(similarity(f, post.frames![post.frames!.length === 1 ? 0 : i] || '') * 100)}% visual</small>)}</div>}
      <p>{evidence.evidence.join(' · ') || 'Insufficient evidence'}</p>
 <div className="row">{link?.status === 'confirmed' ? <button onClick={() => run(() => remove('video_matches', lid + ':' + pid))}>Unlink</button> : <Button onClick={() => decision('confirmed')}>{evidence.score >= c.review ? 'Confirm match' : 'Manually link'}</Button>}
        <button onClick={() => decision('rejected')}>Reject match</button>
        <button onClick={() => run(() => save('duplicate_groups', lid + ':' + pid, {
          ids: [lid, pid]
        }))}>Mark duplicate</button>
      </div>
    </article>}
 {local && <>
      <h2>AI SEO Studio</h2>
      <p>{c.provider} · {c.model} · {best ? 'Highest mean views at ' + best.h + ':00 ' + c.zone + ' (' + best.n + ' posts)' : 'No timing data yet'}</p>
 <div className="row">{['Analyze video', 'Generate SEO', 'Regenerate title', 'Regenerate description', 'Regenerate hashtags'].map((task, i) => <button key={task} disabled={busy} onClick={() => {
          if (confirm('Send five sampled frames and available audio to ' + c.provider + (c.provider === 'Gemini' ? '' : ' and OpenAI for transcription') + '?')) run(async () => {
            const result = await generate(local, owner, c, task, draft);
            const k = ['', '', 'titles', 'description', 'hashtags'][i];
            edit(k ? {
              ...draft,
              [k]: result[k]
            } : result);
          }, 'Draft generated');
        }}>{task}</button>)}</div>
 {draft.scene && <article>
        <strong>{draft.language} · {draft.category} · SEO {draft.score}/100</strong>
        <p>{draft.audio ? draft.dialogue : 'Audio unavailable'} · {draft.characters} · {draft.scene} · {draft.joke} · {draft.tone}</p>
        <small>{draft.keywords} · {draft.suggestions}</small>
      </article>}
 {draft.titles?.map((t: string, i: number) => <button key={i} onClick={() => edit({
        ...draft,
        title: t
      })}>{t}</button>)}
 <div className="pair">
        <article>
          <h3>Current Facebook text</h3>{post?.title}
          <p>{post?.description || 'No description'}</p>
        </article>
        <article>
          <h3>New metadata</h3>{['title', 'description', 'hashtags'].map(k => <label key={k}>{k}
            <textarea value={draft[k] || ''} onChange={e => edit({
              ...draft,
              [k]: e.target.value
            })} />
            <button onClick={() => run(() => navigator.clipboard.writeText(draft[k] || ''), 'Copied')}>
              <Copy />Copy {k}</button>
          </label>)}</article>
      </div>
 <div className="row">
        <Button onClick={() => run(() => save('seo_versions', crypto.randomUUID(), {
          ...draft,
          local: lid
        }, true), 'Draft saved')}>Save draft</Button>
        <select aria-label="Version history" value="" onChange={e => edit(history[+e.target.value].data)}>
          <option value="" disabled>Version history ({history.length})</option>{history.map((r, i) => <option key={r.id} value={i}>{new Date(r.created_at).toLocaleString()}</option>)}</select>
 {post && <button disabled={!writes || !message} onClick={() => confirm('Replace the selected Facebook post message with the new metadata?') && run(() => call('edit', {
          id: pid,
          message,
          confirm: pid
        }))}>Update Facebook message</button>}</div>
 <hr />
      <h2>Publish · {pageName}</h2>
      <p>Existing engagement stays with the original post. Re-uploading never deletes it.</p>
 {!writes && <p>Publishing disabled. Review server settings and select a Page.</p>}
 <div className="row">
        <select value={kind} onChange={e => format(e.target.value)}>
          <option>Reel</option>
          <option>Video</option>
        </select>
        <label>Publish at · {c.zone}
          <input type="datetime-local" value={due} onChange={e => time(e.target.value)} />
        </label>
 <button onClick={() => run(async () => {
          const d = new Date(nextSlot(c, jobs));
          time(localTime(d, c.zone));
        }, 'Next slot selected')}>Next slot · {c.zone}</button>
 <label>
          <input type="checkbox" checked={replacement} onChange={e => replace(e.target.checked)} /> Re-upload selected post</label>
 <Button disabled={!writes || busy || local.uploaded && !replacement || !draft.title || !!local.missing || replacement && (link?.status !== 'confirmed' || !post || !history.some(r => r.data.model) || !url)} onClick={() => run(publish, 'Upload queued')}>Confirm {due ? 'schedule' : 'publication'}</Button>{progress}{upload && <button onClick={() => upload.abort()}>Cancel staging</button>}</div>
 {replacement && <small>Preview the local video, confirm the match to the original and generate SEO before re-uploading.</small>}</>}
 {post && <>
      <hr />
      <Button variant="destructive" disabled={busy || !writes || post.protected || post.source !== 'Graph'} onClick={() => prompt('Permanently delete this Facebook post and its engagement? Type ' + pid + ' to confirm.') === pid && run(async () => {
        await call('delete', {
          id: pid,
          confirm: pid
        });
        close();
      }, 'Post deleted')}>Delete Facebook post</Button>
    </>}
 </dialog>;
}
