import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, Sparkles } from 'lucide-react';
import { about, clean, cut, toPost, videoPath } from '../server/seo';
import { tagList, type Texts as All } from '../server/textfile';
import { client } from './data';
import type { Clip } from './match';
import { date, Thumb, type Run } from './ui';
import { Badge } from './components/ui/badge';
import { Button } from './components/ui/button';
const size = 20;
const name = 'MiniGiggles';
type Saved = { texts: All; waiting: string[] };
async function ask<T = Saved>(body?: object): Promise<T> {
  const r = await fetch('/api/texts', body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await r.json();
  if (!r.ok) throw Error(data.error);
  return data;
}
const Count = ({ text, best }: { text: string; best: number }) => <small className={text.trim().length > best ? 'over' : ''}>{text.trim().length} characters. Up to {best} is best.</small>;
function Editor({ clip, saved, run, busy, close }: { clip: Clip; saved?: [string, string, string]; run: Run; busy: boolean; close: () => void }) {
  const [title, setTitle] = useState(saved?.[0] ?? ''),
    [description, setDescription] = useState(saved?.[1] ?? ''),
    [tags, setTags] = useState(saved?.[2] ?? '');
  const [writing, wait] = useState(''),
    [problem, warn] = useState('');
  const post = toPost(clip.id, clip);
  async function write(writer: string) {
    if ((title.trim() || description.trim()) && !confirm('Replace the text in the boxes?')) return;
    wait(writer);
    warn('');
    try {
      const { text } = await ask<{ text: [string, string, string] }>({ id: clip.id, writer, post: (clip.description || post.title).slice(0, 3000) });
      setTitle(text[0]);
      setDescription(text[1]);
      setTags(text[2]);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait('');
    }
  }
  const preview = { ...post, title: title.trim() || post.title, description: description.trim() || post.description };
  const send = (body: object, message: string) => run(async () => {
    client.setQueryData(['texts'], await ask({ id: clip.id, ...body }));
    close();
  }, message);
  return <form className="seo-edit" onSubmit={e => {
    e.preventDefault();
    send({ title, description, tags }, 'Saved on this computer. It goes live after you push.');
  }}>
    <details open={!saved}><summary>Text on Facebook</summary><p dir="auto">{clip.description || post.title}</p></details>
    <div className="row">{[['claude', 'Claude'], ['codex', 'Codex']].map(([id, label]) => <button key={id} type="button" disabled={!!writing} onClick={() => write(id)}><Sparkles />{writing === id ? label + ' is writing…' : 'Write with ' + label}</button>)}</div>
    <small role="status">{writing ? 'This can take up to two minutes.' : 'Fills in the boxes from the Facebook text, using the program on this computer. Check it, then press Save.'}</small>
    {problem && <p role="alert">{problem}</p>}
    <label>Title<input autoFocus required dir="auto" maxLength={120} value={title} onChange={e => setTitle(e.target.value)} /><Count text={title} best={60} /></label>
    <label>Description<textarea required dir="auto" rows={3} maxLength={500} value={description} onChange={e => setDescription(e.target.value)} /><Count text={description} best={155} /></label>
    <label>Tags<input dir="auto" value={tags} placeholder="#UrduComedy #FunnyKids #MiniGiggles" onChange={e => setTags(e.target.value)} onBlur={() => setTags(tagList(tags).join(' '))} /><small>3 to 5 tags are enough.</small></label>
    <div className="google"><small>How it can look on Google</small><small>theminigiggles.com{videoPath(post)}</small><b dir="auto">{cut(clean(preview.title), 60)} | {name}</b><p dir="auto">{about(preview, name)}</p></div>
    <div className="row">
      <Button type="submit" disabled={busy || !!writing}>Save</Button>
      <button type="button" onClick={close}>Cancel</button>
      {saved && <button type="button" disabled={busy} onClick={() => confirm('Remove this text? The website will show the Facebook text instead.') && send({ remove: true }, 'Removed on this computer. The website changes after you push.')}>Use Facebook text</button>}
    </div>
  </form>;
}
// The website's own title, description and tags for each video. Only in the local app: it saves to a file that is then pushed.
export default function Texts({ posts, selected, run, busy }: { posts: Clip[]; selected?: string; run: Run; busy: boolean }) {
  const q = useQuery({ queryKey: ['texts'], queryFn: () => ask() });
  const [show, filter] = useState('new'),
    [query, search] = useState(''),
    [at, turn] = useState(0),
    [open, edit] = useState('');
  const all = useMemo(() => posts.filter(p => p.source === 'Graph' && p.url && (!selected || p.page === selected))
    .sort((a, b) => String(b.published).localeCompare(String(a.published))), [posts, selected]);
  if (!q.data) return <section>{q.error ? <p role="alert">{q.error.message}</p> : <p>Loading…</p>}</section>;
  const { texts, waiting } = q.data;
  const lists: [string, string, Clip[]][] = [['new', 'Needs text', all.filter(p => !texts[p.id])], ['waiting', 'Not pushed yet', all.filter(p => waiting.includes(p.id))], ['all', 'All videos', all]];
  const want = query.trim().toLowerCase();
  const found = lists.find(l => l[0] === show)![2].filter(p => [toPost(p.id, p).title, ...(texts[p.id] || [])].join(' ').toLowerCase().includes(want));
  const pages = Math.max(1, Math.ceil(found.length / size)),
    now = Math.min(at, pages - 1);
  return <section className="library seo-texts">
    <p>These texts are for the website and Google only. Your Facebook posts stay the same. New Facebook videos appear under Needs text by themselves.</p>
    {!!waiting.length && <p className="alert">{waiting.length} {waiting.length === 1 ? 'video is' : 'videos are'} saved on this computer only. Commit and push to main to put {waiting.length === 1 ? 'it' : 'them'} on the live website.</p>}
    <div className="segment">{lists.map(([id, label, l]) => <button key={id} aria-pressed={show === id} onClick={() => {
      filter(id);
      turn(0);
      edit('');
    }}>{label} ({l.length.toLocaleString()})</button>)}</div>
    <div className="search"><Search /><input placeholder="Search titles, descriptions and tags" aria-label="Search titles, descriptions and tags" value={query} onChange={e => {
      search(e.target.value);
      turn(0);
    }} /></div>
    {!found.length ? <p>{want ? 'No videos found.' : show === 'new' ? 'Every video has its own text.' : show === 'waiting' ? 'Everything saved here is already pushed.' : 'No videos yet.'}</p>
      : <ul className="log">{found.slice(now * size, now * size + size).map(p => {
        const own = texts[p.id], heading = own?.[0] || toPost(p.id, p).title;
        return <li key={p.id}>
          <Thumb v={p} />
          <span><b dir="auto">{heading}</b><small dir="auto">{own ? own[1] : 'Shows its Facebook text'}</small>{own && <small dir="auto">{own[2]}</small>}</span>
          {waiting.includes(p.id) ? <Badge>Not pushed yet</Badge> : !own && <Badge tone="muted">Needs text</Badge>}
          <time dateTime={p.published}>{date(p.published)}</time>
          <button aria-expanded={open === p.id} aria-label={(own ? 'Edit' : 'Add text') + ': ' + heading} onClick={() => edit(open === p.id ? '' : p.id)}>{own ? 'Edit' : 'Add text'}</button>
          {open === p.id && <Editor clip={p} saved={own} run={run} busy={busy} close={() => edit('')} />}
        </li>;
      })}</ul>}
    {pages > 1 && <nav className="pager" aria-label="Video SEO pages">
      <button disabled={!now} onClick={() => turn(now - 1)}>‹ Previous</button>
      <span>Page {now + 1} of {pages}</span>
      <button disabled={now + 1 >= pages} onClick={() => turn(now + 1)}>Next ›</button>
    </nav>}
  </section>;
}
