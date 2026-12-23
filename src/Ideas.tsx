import { useState } from 'react';
import { call, remove, save } from './data';
import type { Clip, Settings } from './match';
import { aiLocked } from './Comments';
import { notes, useNotes } from './Saved';
import { date, title, type Run } from './ui';
import { Button } from './components/ui/button';
type Idea = { title: string; hook: string; scene: string; dialogue: string; tags: string; why: string };
const parts = [['hook', 'First 2 seconds'], ['scene', 'Scene'], ['dialogue', 'Dialogue'], ['why', 'Why it may work'], ['tags', 'Tags']] as const;
const text = (i: Idea) => [i.title, ...parts.map(([k, name]) => name + ': ' + i[k])].join('\n\n');
export default function Ideas({ posts, config, status, run, busy }: { posts: Clip[]; config: Settings; status: any; run: Run; busy: boolean }) {
  const { list: videos } = useNotes(false),
    { list: kept, q } = useNotes(true);
  const [topic, about] = useState(''),
    [skip, omit] = useState<string[]>([]),
    [ideas, set] = useState<Idea[]>([]);
  const used = videos.slice(0, 20).filter(v => !skip.includes(v.id));
  const locked = aiLocked(status, config.provider);
  const card = (i: Idea, actions: React.ReactNode, key: string, note?: string) => <article key={key}>
    {note && <small>{note}</small>}
    <h3 dir="auto">{i.title}</h3>
    <dl>{parts.map(([k, name]) => <div key={k}><dt>{name}</dt><dd dir="auto">{i[k]}</dd></div>)}</dl>
    <div className="row">{actions}<button onClick={() => run(() => navigator.clipboard.writeText(text(i)), 'Copied')}>Copy</button></div>
  </article>;
  return <>
    <section>
      <h2>Get new video ideas</h2>
      <p>The AI looks at the themes of your saved videos and your ten most viewed videos, then suggests original ideas. It is told not to copy them; check each idea yourself.</p>
      <label>Topic (optional)
        <input value={topic} maxLength={300} placeholder="Eid, school, rainy day…" onChange={e => about(e.target.value)} />
      </label>
      {videos.length > 0 ? <fieldset>
        <legend>Learn from these saved videos</legend>
        {videos.slice(0, 20).map(v => <label className="tick" key={v.id}>
          <input type="checkbox" checked={!skip.includes(v.id)} onChange={() => omit(skip.includes(v.id) ? skip.filter(i => i !== v.id) : [...skip, v.id])} />
          <span dir="auto">{v.data.title}</span>
        </label>)}
      </fieldset> : <p>No saved videos yet, so only your own videos will be used.</p>}
      <Button disabled={busy || !!locked} onClick={() => run(async () => {
        const best = posts.filter(v => (v.views ?? 0) > 0).sort((a, b) => b.views! - a.views!).slice(0, 10).map(v => title(v).slice(0, 600));
        const saved = used.map(({ data: v }) => [v.title, v.note].filter(Boolean).join('. ').slice(0, 600));
        set((await call('ideas', { provider: config.provider, model: config.model, language: config.language, topic, saved, best })).ideas);
      }, 'New ideas ready. Save the ones you like.')}>Suggest ideas</Button>
      <small>{locked || 'Sends these titles and your notes to ' + config.provider + '. Ideas you do not save are lost when you leave this page.'}</small>
      <div className="notes">{ideas.map((i, n) => card(i, <button disabled={busy} onClick={() => run(async () => {
        await save(notes, crypto.randomUUID(), { ...i, kind: 'Idea' });
        set(ideas.filter(x => x !== i));
      }, 'Idea saved')}>Save idea</button>, 'new' + n))}</div>
    </section>
    <section>
      <h2>Saved ideas ({kept.length})</h2>
      {q.error ? <p role="alert">{q.error.message}</p> : !kept.length && <p>{q.isPending ? 'Loading…' : 'Ideas you save will be listed here.'}</p>}
      <div className="notes">{kept.map(r => card(r.data as Idea, <button disabled={busy} onClick={() => confirm('Delete this idea?') && run(() => remove(notes, r.id), 'Deleted')}>Delete</button>, r.id, 'Saved ' + date(r.created_at)))}</div>
    </section>
  </>;
}
