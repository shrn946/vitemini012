import { forget } from './cached.js';
import { active, graph, type Store } from './core.js';
// Facebook does not tell us when somebody deletes a post there, so our list is compared with Facebook's.
// Each time the newest 100 posts are checked, and one older group of 100, which moves on until all posts had their turn.
export const goneJob = (page: string) => page + ':gone';
type Row = { id: string; data: any };
export async function checkGone(s: Store, until: number) {
  const { id: page, access_token } = await active(s);
  const look = async (before?: string) => {
    const got = await graph(page + '/published_posts', access_token, { limit: '100', fields: 'id,created_time', ...(before ? { until: String(Math.floor(Date.parse(before) / 1000) + 1) } : {}) });
    const listed: { id: string; created_time: string }[] = got.data;
    // An empty answer proves nothing.
    if (!listed.length) return { changed: 0, next: undefined };
    const oldest = listed.map(p => p.created_time).sort()[0], more = !!got.paging?.next && oldest !== before;
    // A post of the last minutes may not be in Facebook's list yet.
    const rows = await s.db.from('facebook_posts').select('id,data').eq('owner', s.owner).eq('data->>page', page).eq('data->>source', 'Graph')
      .gt('data->>published', more ? oldest : '').lte('data->>published', before || new Date(Date.now() - 15 * 60000).toISOString()).limit(1000);
    if (rows.error) throw Error('Database read failed');
    const here = new Set(listed.map(p => p.id)), changed: string[] = [];
    // Restored on Facebook, so it comes back here too. Posts deleted in the admin app have no `gone`.
    for (const { id } of (rows.data as Row[]).filter(r => r.data.gone && here.has(r.id))) {
      const post = { ...(await s.get('facebook_posts', id))?.data };
      delete post.deleted;
      delete post.gone;
      await s.put('facebook_posts', post, id);
      changed.push(id);
    }
    // Missing from the list is not enough: Facebook must also say that the post itself does not exist (error 100).
    // In a random order, so posts that Facebook only leaves out of its list cannot keep the others waiting.
    const missing = (rows.data as Row[]).filter(r => !r.data.deleted && !here.has(r.id)).map(r => ({ r, n: Math.random() })).sort((a, b) => a.n - b.n).slice(0, 25);
    for (let i = 0; i < missing.length && Date.now() < until; i += 5) await Promise.all(missing.slice(i, i + 5).map(async ({ r: { id } }) => {
      const dead = await graph(id, access_token, { fields: 'id' }).then(() => false, e => /rejected \(100\)/.test(String(e)));
      if (!dead) return;
      const post = (await s.get('facebook_posts', id))?.data;
      await s.put('deleted_history', post, id);
      await s.put('facebook_posts', { ...post, deleted: true, gone: new Date().toISOString() }, id);
      changed.push(id);
    }));
    await forget(changed);
    return { changed: changed.length, next: more ? oldest : undefined };
  };
  const newest = await look();
  const before: string | undefined = (await s.get('sync_jobs', goneJob(page)))?.data.before || newest.next;
  if (!before || Date.now() > until) return newest.changed;
  const older = await look(before);
  await s.put('sync_jobs', { before: older.next }, goneJob(page));
  return newest.changed + older.changed;
}
