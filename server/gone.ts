import { forget } from './cached.js';
import { active, graph, type Store } from './core.js';
// Facebook does not tell us when somebody deletes a post there, so our list is compared with Facebook's in two ways:
// posts that are missing from its list, and videos that no longer exist although their post is still listed (deleted Reels).
// Each time the newest ones are checked and a group of older ones, which moves on until all had their turn.
export const goneJob = (page: string) => page + ':gone';
type Row = { id: string; data: any };
const newestVideos = 20, olderVideos = 10;
export async function checkGone(s: Store, until: number) {
  const { id: page, access_token } = await active(s);
  const job: { before?: string; video?: string } = (await s.get('sync_jobs', goneJob(page)))?.data || {};
  // A post of the last minutes may not be ready at Facebook yet.
  const ready = new Date(Date.now() - 15 * 60000).toISOString(), changed = new Set<string>();
  const saved = () => s.db.from('facebook_posts').select('id,data').eq('owner', s.owner).eq('data->>page', page).eq('data->>source', 'Graph');
  const rowsOf = async (query: PromiseLike<{ data: unknown; error: unknown }>) => {
    const { data, error } = await query;
    if (error) throw Error('Database read failed');
    return data as Row[];
  };
  // Error 100 means that it does not exist. Any other answer proves nothing.
  const ask = (id: string) => graph(id, access_token, { fields: 'id' }).then(() => 'here', e => /rejected \(100\)/.test(String(e)) ? 'gone' : 'unknown');
  const inTurn = async <T>(list: T[], work: (one: T) => Promise<unknown>) => {
    for (let i = 0; i < list.length && Date.now() < until; i += 5) await Promise.all(list.slice(i, i + 5).map(work));
  };
  const remove = async (id: string) => {
    const post = (await s.get('facebook_posts', id))?.data;
    if (!post || post.deleted) return;
    await s.put('deleted_history', post, id);
    await s.put('facebook_posts', { ...post, deleted: true, gone: new Date().toISOString() }, id);
    changed.add(id);
  };
  const compare = async (before?: string) => {
    const got = await graph(page + '/published_posts', access_token, { limit: '100', fields: 'id,created_time', ...(before ? { until: String(Math.floor(Date.parse(before) / 1000) + 1) } : {}) });
    const listed: { id: string; created_time: string }[] = got.data;
    // An empty answer proves nothing.
    if (!listed.length) return undefined;
    const oldest = listed.map(p => p.created_time).sort()[0], more = !!got.paging?.next && oldest !== before;
    const rows = await rowsOf(saved().gt('data->>published', more ? oldest : '').lte('data->>published', before || ready).limit(1000));
    const here = new Set(listed.map(p => p.id));
    // Restored on Facebook, so it comes back here too. Posts deleted in the admin app have no `gone`.
    await inTurn(rows.filter(r => r.data.gone && here.has(r.id)).slice(0, 10), async ({ id, data }) => {
      if (await ask(data.video || id) !== 'here') return;
      const post = { ...(await s.get('facebook_posts', id))?.data };
      delete post.deleted;
      delete post.gone;
      await s.put('facebook_posts', post, id);
      changed.add(id);
    });
    // Missing from the list is not enough: Facebook must also say that the post itself does not exist.
    // In a random order, so posts that Facebook only leaves out of its list cannot keep the others waiting.
    const missing = rows.filter(r => !r.data.deleted && !here.has(r.id)).map(r => ({ r, n: Math.random() })).sort((a, b) => a.n - b.n).slice(0, 25);
    await inTurn(missing, async ({ r }) => await ask(r.id) === 'gone' && remove(r.id));
    return more ? oldest : undefined;
  };
  // Returns where to go on next time, or nothing at the end of the list.
  const videos = async (below: string, count: number) => {
    const rows = await rowsOf(saved().is('data->deleted', null).not('data->>video', 'is', null).lt('data->>published', below).order('data->>published', { ascending: false }).limit(count));
    const answers: [string, string][] = [];
    await inTurn(rows, async r => answers.push([r.id, await ask(r.data.video)]));
    // When not one of them can be read, the connection is the problem rather than the videos.
    if (answers.some(([, a]) => a === 'here')) for (const [id, a] of answers) if (a === 'gone') await remove(id);
    return rows.length === count ? rows.at(-1)!.data.published as string : undefined;
  };
  const next: typeof job = {};
  try {
    const rest = await videos(ready, newestVideos);
    const from = job.video || rest;
    if (from) next.video = await videos(from, olderVideos);
    const edge = await compare(), before = job.before || edge;
    if (before && Date.now() < until) next.before = await compare(before);
    await s.put('sync_jobs', next, goneJob(page));
  } finally {
    await forget([...changed]);
  }
  return changed.size;
}
