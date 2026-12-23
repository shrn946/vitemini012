import { useEffect, useRef, useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { call, useRows } from './data';
import type { Clip, Settings } from './match';
import { AllowComments } from './Settings';
import { useNotes } from './Saved';
import { date, fmt, title, type Run } from './ui';
import { Button } from './components/ui/button';
const keys: Record<string, string> = { Gemini: 'GEMINI_API_KEY', Claude: 'ANTHROPIC_API_KEY', OpenAI: 'OPENAI_API_KEY' };
// Why the AI buttons cannot be pressed, or nothing when they can.
export function aiLocked(status: any, provider: string) {
  return !status ? 'Waiting for the server.' : status.configured?.[keys[provider]] ? '' : 'AI writing is off: add ' + keys[provider] + ' in Vercel, then redeploy. You can still write by hand.';
}
const states: Record<string, string> = { published: 'Published', copied: 'Posted by hand', failed: 'Not posted', uncertain: 'Not confirmed: check the post', sending: 'Not confirmed: check the post' };
type Comment = { id: string; message: string; name?: string; mine: boolean; created: string; likes?: number; replies?: number; open: boolean };
export default function Comments({ posts, config, status, run, busy, target, aim }: { posts: Clip[]; config: Settings; status: any; run: Run; busy: boolean; target: string; aim: (to: string) => void }) {
  const { list: saved } = useNotes(false),
    historyQ = useRows('scheduled_posts');
  const [message, write] = useState(''),
    [reply, answer] = useState<Comment>(),
    [options, offer] = useState<string[]>([]),
    [tone, setTone] = useState('Funny'),
    [language, speak] = useState(config.language);
  const attempt = useRef<string>(undefined);
  const box = useRef<HTMLTextAreaElement>(null);
  const own = posts.filter(v => v.source === 'Graph').sort((a, b) => String(b.published || '').localeCompare(String(a.published || '')));
  const post = target.startsWith('post:') ? own.find(v => 'post:' + v.id === target) : undefined,
    other = target.startsWith('saved:') ? saved.find(r => 'saved:' + r.id === target) : undefined;
  const read = useInfiniteQuery({
    queryKey: ['comments', post?.id],
    queryFn: ({ pageParam }) => call('comments', { id: post!.id, after: pageParam }) as Promise<{ comments: Comment[]; next?: string }>,
    initialPageParam: undefined as string | undefined,
    getNextPageParam: last => last.next || undefined,
    enabled: !!post,
    retry: false
  });
  // A new text or video is a new comment; the same one keeps its id so it cannot be sent twice.
  useEffect(() => {
    attempt.current = undefined;
  }, [message, target, reply]);
  const choose = (to: string) => {
    aim(to);
    write('');
    answer(undefined);
    offer([]);
  };
  const granted = status?.granted?.includes('pages_manage_engagement');
  const noAi = aiLocked(status, config.provider);
  const locked = !status?.selected ? 'Select a Facebook Page first.'
    : !status.writes ? 'Publishing is switched off on the server. In Vercel, set ENABLE_META_WRITES to true for Production, then redeploy.'
      : !granted ? 'Facebook has not given this app permission to comment yet. Press Allow commenting.'
        : !message.trim() ? 'Write a comment first.' : '';
  const history = (historyQ.data || []).filter(r => r.data.kind === 'comment').sort((a, b) => b.created_at.localeCompare(a.created_at));
  const publish = () => {
    if (!post || !confirm('Publish this ' + (reply ? 'reply' : 'comment') + ' on Facebook as ' + (status.pages?.find((p: any) => p.id === status.selected)?.name || 'your Page') + '?\n\n' + message.trim())) return;
    run(async () => {
      const id = attempt.current ??= crypto.randomUUID();
      try {
        await call('comment', { id, post: post.id, reply: reply?.id, to: reply?.name, message, confirmed: true });
      } catch (e) {
        // The server answered, so another press is a new try. With no answer the id stays.
        if (/^(Missing|Meta|Cannot|Publishing|Invalid)/.test((e as Error).message)) attempt.current = undefined;
        throw e;
      }
      write('');
      answer(undefined);
      offer([]);
    }, 'Published on Facebook');
  };
  return <>
    <section>
      <label>Video
        <select value={post || other ? target : ''} onChange={e => choose(e.target.value)}>
          <option value="">Choose a video</option>
          <optgroup label="Saved videos from other Pages">{saved.map(r => <option key={r.id} value={'saved:' + r.id}>{r.data.title}</option>)}</optgroup>
          <optgroup label="Your videos, newest first">{own.map(v => <option key={v.id} value={'post:' + v.id}>{title(v)}</option>)}</optgroup>
        </select>
      </label>
      {!post && !other && <p>Choose one of your videos to read and answer its comments, or a saved video to write a comment for it.</p>}
      {(post?.url || other) && <a href={post?.url || other?.data.url} target="_blank" rel="noreferrer">Open video ↗</a>}
      {(post || other) && <div className={post ? 'pair' : undefined}>
        <article>
          <h3>{reply ? 'Reply to ' + (reply.name || 'a viewer') : 'Write a comment'}</h3>
          {reply && <div className="suggestion"><p dir="auto">{reply.message}</p><button onClick={() => {
            answer(undefined);
            offer([]);
          }}>Comment on the video instead</button></div>}
          <div className="row">
            <label>Tone
              <select value={tone} onChange={e => setTone(e.target.value)}>{['Funny', 'Friendly', 'Warm', 'Curious'].map(t => <option key={t}>{t}</option>)}</select>
            </label>
            <label>Language
              <input value={language} maxLength={60} onChange={e => speak(e.target.value)} />
            </label>
          </div>
          <button disabled={busy || !!noAi} onClick={() => run(async () => {
            const video = post ? post.description || title(post) : [other!.data.title, other!.data.page, other!.data.note].filter(Boolean).join('\n');
            offer((await call('draft', { provider: config.provider, model: config.model, language, tone, video: video.slice(0, 4000), comment: reply?.message.slice(0, 2000) || undefined, other: !post })).comments);
          }, 'Suggestions ready. Pick one and edit it.')}>Suggest with AI</button>
          <small>{noAi || 'Sends the video text' + (reply ? ' and this viewer comment' : '') + ' to ' + config.provider + '.'}</small>
          {options.map(o => <div className="suggestion" key={o}><p dir="auto">{o}</p><button onClick={() => {
            write(o);
            box.current?.focus();
          }}>Use this</button></div>)}
          <label>{reply ? 'Your reply' : 'Your comment'}
            <textarea ref={box} dir="auto" rows={4} maxLength={2000} value={message} onChange={e => write(e.target.value)} />
          </label>
          {post ? <>
            <div className="row">
              <Button disabled={busy || !!locked} onClick={publish}>{reply ? 'Publish reply' : 'Publish comment'}</Button>
              {status?.pages && !granted && <AllowComments run={run} />}
            </div>
            {locked && <small role="status">{locked}</small>}
          </> : <>
            <div className="row">
              <Button disabled={!message.trim()} onClick={() => run(() => navigator.clipboard.writeText(message.trim()), 'Copied. Open the video and paste it.')}>Copy comment</Button>
              <button disabled={busy || !message.trim()} onClick={() => run(async () => {
                await call('comment-log', { url: other!.data.url, title: other!.data.title, message });
                write('');
              }, 'Added to comment history')}>I posted it</button>
            </div>
            <small>Facebook does not let apps comment on other Pages. Copy the comment, open the video, switch to your Page and paste it.</small>
          </>}
        </article>
        {post && <article>
          <h3>Comments on this video</h3>
          {read.isPending && <p>Loading comments…</p>}
          {read.error && <p role="alert">{read.error.message}</p>}
          {read.data && !read.data.pages.some(p => p.comments.length) && <p>No comments to show.</p>}
          <div className="talk">{read.data?.pages.flatMap(p => p.comments).map(c => <div key={c.id}>
            <b>{c.mine ? 'Your Page' : c.name || 'Facebook user'}</b>
            <p dir="auto">{c.message || 'Sticker or photo'}</p>
            <div className="row">
              <small>{date(c.created)} · {fmt(c.likes)} likes · {fmt(c.replies)} replies</small>
              {c.open && <button onClick={() => {
                answer(c);
                offer([]);
                write('');
                box.current?.focus();
              }}>Reply</button>}
            </div>
          </div>)}</div>
          {read.hasNextPage && <button disabled={read.isFetching} onClick={() => read.fetchNextPage()}>Show more</button>}
        </article>}
      </div>}
    </section>
    <section>
      <div className="row between">
        <h2>Comment history ({history.length})</h2>
        <button disabled={busy || !history.some(r => r.data.state === 'published')} onClick={() => run(async () => {
          const r = await call('comment-stats');
          return r.updated + ' of ' + r.total + ' comments updated';
        })}>Refresh likes and replies</button>
      </div>
      {historyQ.error ? <p role="alert">{historyQ.error.message}</p> : !history.length && <p>{historyQ.isPending ? 'Loading…' : 'Comments you publish here will be listed with their likes and replies.'}</p>}
      <div className="notes">{history.map(({ id, data: c, created_at }) => <article key={id}>
        <small>{states[c.state] || c.state} · {date(created_at)}{c.reply && ' · reply to ' + (c.to || 'a viewer')}</small>
        <p dir="auto">{c.message}</p>
        <small>{c.state === 'published' ? fmt(c.likes) + ' likes · ' + fmt(c.replies) + ' replies' + (c.checked ? ' · checked ' + date(c.checked) : '') : ''}</small>
        {c.url && <a href={c.url} target="_blank" rel="noreferrer">{c.title || 'Open video'} ↗</a>}
      </article>)}</div>
    </section>
  </>;
}
