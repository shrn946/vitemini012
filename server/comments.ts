import { z } from 'zod';
import { active, graph, refused, writes, type Store } from './core.js';
// Comment records live in scheduled_posts, which the browser can read but only the server can write.
const table = 'scheduled_posts';
const post = z.string().regex(/^\d+_\d+$/);
const text = z.string().trim().min(1).max(2000);
async function own(s: Store, id: string) {
  const page = await active(s), original = (await s.get('facebook_posts', id))?.data;
  if (!original || original.source !== 'Graph' || original.page !== page.id || original.deleted) throw Error('Invalid Page post');
  return { page, original };
}
// Error 10 and 200 both mean the Page has not given the app this permission.
const explain = (e: unknown, need: string) => /\((10|200|283)\)/.test(String(e)) ? Error('Missing permission: ' + need) : e;
export async function comments(s: Store, input: any) {
  const { page } = await own(s, post.parse(input.id));
  const after = z.string().max(4096).optional().parse(input.after);
  const list = await graph(input.id + '/comments', page.access_token, {
    fields: 'id,message,from{name,id},created_time,like_count,comment_count,can_comment',
    order: 'reverse_chronological',
    limit: '25',
    ...(after ? { after } : {})
  }).catch(e => { throw explain(e, 'Facebook has not let the app read comments. Press Allow commenting and approve every permission.'); });
  return {
    comments: list.data.map((c: any) => ({ id: c.id, message: c.message || '', name: c.from?.name, mine: c.from?.id === page.id, created: c.created_time, likes: c.like_count, replies: c.comment_count, open: c.can_comment !== false })),
    next: list.paging?.next ? list.paging.cursors?.after : null
  };
}
export async function publish(s: Store, input: any) {
  writes();
  const b = z.object({ id: z.string().uuid(), post, reply: post.optional(), to: z.string().max(200).optional(), message: text, confirmed: z.literal(true) }).parse(input);
  const { page, original } = await own(s, b.post);
  const record: Record<string, unknown> = { kind: 'comment', page: page.id, post: b.post, reply: b.reply, to: b.to, message: b.message, url: original.url, title: original.title || original.description?.slice(0, 70), state: 'sending' };
  // The first request with this id wins, so a double click cannot comment twice.
  const claim = await s.db.from(table).insert({ owner: s.owner, id: b.id, data: record });
  if (claim.error) throw Error(claim.error.code === '23505' ? 'Already sent. Check Comment history.' : 'Database write failed');
  let result;
  try {
    result = await graph((b.reply || b.post) + '/comments', page.access_token, { message: b.message }, 'POST');
  } catch (e) {
    // Only a clear refusal means nothing was posted; a timeout or a Facebook fault may still have gone through.
    const no = refused(e);
    await s.put(table, { ...record, state: no ? 'failed' : 'uncertain' }, b.id);
    if (!no) throw Error('Cannot confirm the comment. Look at the post before sending it again.');
    throw explain(e, 'Facebook has not let the app comment. Press Allow commenting and approve every permission.');
  }
  await s.put(table, { ...record, state: 'published', comment: result.id, likes: 0, replies: 0 }, b.id);
  return { id: result.id };
}
// Comments on other Pages are pasted by hand, so this only keeps a note of them.
export async function log(s: Store, input: any) {
  const b = z.object({ url: z.string().max(2000).url().startsWith('https://'), title: z.string().max(300).optional(), message: text }).parse(input);
  await s.put(table, { kind: 'comment', ...b, state: 'copied' });
  return { ok: true };
}
export async function stats(s: Store) {
  const page = await active(s);
  const { data, error } = await s.db.from(table).select('id,data').eq('owner', s.owner).eq('data->>kind', 'comment').eq('data->>state', 'published').eq('data->>page', page.id).order('created_at', { ascending: false }).limit(50);
  if (error) throw Error('Database read failed');
  let updated = 0, failed: unknown;
  for (let i = 0; i < data.length; i += 10) await Promise.all(data.slice(i, i + 10).map(async r => {
    try {
      const c = await graph(r.data.comment, page.access_token, { fields: 'like_count,comment_count' });
      await s.put(table, { ...r.data, likes: c.like_count, replies: c.comment_count, checked: new Date().toISOString() }, r.id);
      updated++;
    } catch (e) {
      failed = e;
    }
  }));
  if (!updated && failed) throw explain(failed, 'Facebook has not let the app read comments. Press Allow commenting and approve every permission.');
  return { updated, total: data.length };
}
