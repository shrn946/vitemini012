import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { defaultPage, reveal, seal, type Store } from '../server/core.ts';
import { readStats, refresh, sync } from '../server/meta.ts';
import { imagesOf } from '../server/pictures.ts';

process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString('base64');
process.env.META_GRAPH_API_VERSION = 'v0';
const pages = [{ id: '1', name: 'Other', access_token: 'a' }, { id: defaultPage, name: 'MiniGiggles', access_token: 'b' }];

test('MiniGiggles is the Page until another one is picked', () => {
  assert.equal(reveal(seal({ pages })).selected, defaultPage);
  assert.equal(reveal(seal({ pages, selected: '1' })).selected, '1');
  assert.equal(reveal(seal({ pages, selected: 'gone' })).selected, defaultPage);
  assert.equal(reveal(seal({ pages: pages.slice(0, 1) })).selected, undefined);
});

// A small in-memory stand-in for the database and Facebook.
function setup(saved: string[], posts: { id: string; type: string }[]) {
  const rows: Record<string, Record<string, any>> = { facebook_connections: { main: { data: { secret: seal({ pages }) } } }, facebook_posts: Object.fromEntries(saved.map(id => [id, { data: {} }])), sync_jobs: { [defaultPage + ':pictures']: { data: { completed: 1 } } } };
  const table = (name: string) => ({
    update: ({ data }: any) => {
      let id = '';
      const q: any = {
        eq: (k: string, v: string) => (k === 'id' && (id = v), q),
        lt: (_: string, at: string) => ({ select: async () => {
          const hit = rows[name][id]?.data.at < at;
          if (hit) rows[name][id] = { data };
          return { data: hit ? [{ id }] : [], error: null };
        } })
      };
      return q;
    },
    insert: async ({ id, data }: any) => rows[name][id] ? { error: { code: '23505' } } : (rows[name][id] = { data }, { error: null }),
    select: () => {
      // The question about deleted posts has its own test, so it finds nothing here.
      const q: any = { eq: () => q, gt: () => q, lte: () => q, lt: () => q, is: () => q, not: () => q, order: () => q, limit: async () => ({ data: [], error: null }), in: async (_: string, ids: string[]) => ({ data: ids.filter(i => rows[name][i]).map(id => ({ id, data: rows[name][id].data })), error: null }) };
      return q;
    }
  });
  const s = { owner: 'o', db: { from: table }, get: async (t: string, id = 'main') => rows[t]?.[id], put: async (t: string, data: any, id: string) => { (rows[t] ??= {})[id] = { data }; } } as unknown as Store;
  let calls = 0;
  globalThis.fetch = (async (url: string) => {
    calls++;
    const path = new URL(url).pathname;
    return Response.json(path.endsWith('/published_posts')
      ? { data: posts.map(p => ({ id: p.id, message: 'Hi', created_time: 'x', permalink_url: 'u', attachments: { data: [{ type: p.type, target: { id: '9' }, ...(p.type === 'video_inline' ? {} : { media: { image: { src: 'https://x.fbcdn.net/p.jpg' } } }) }] } })) }
      : path.endsWith('/video_insights') ? { data: [] } : { length: 5 });
  }) as typeof fetch;
  return { s, rows, calls: () => calls };
}

test('opening the website brings in a new Facebook video, at most every two minutes', async () => {
  const x = setup(['p_1'], [{ id: 'p_2', type: 'video_inline' }, { id: 'p_1', type: 'video_inline' }]);
  assert.equal((await refresh(x.s, Date.now() + 5000)).added, 2);
  assert.equal(x.rows.facebook_posts.p_2.data.page, defaultPage);
  const before = x.calls();
  assert.equal((await refresh(x.s, Date.now() + 5000)).added, 0);
  assert.equal(x.calls(), before);
  x.rows.sync_jobs.website.data.at = new Date(Date.now() - 3 * 60000).toISOString();
  assert.equal((await refresh(x.s, Date.now() + 5000)).added, 0);
  // One request for new posts, one for deleted ones.
  assert.equal(x.calls(), before + 2);
});
test('a video saved before its cover was ready is read again', async () => {
  const x = setup(['p_1'], [{ id: 'p_1', type: 'video_inline' }]);
  x.rows.facebook_posts.p_1.data = { published: new Date().toISOString(), title: 'Kept' };
  const base = globalThis.fetch;
  globalThis.fetch = (async (url: string, init?: RequestInit) => new URL(url).pathname.endsWith('/9') ? Response.json({ length: 5, picture: 'https://x.fbcdn.net/a.jpg' }) : base(url, init)) as typeof fetch;
  assert.equal((await refresh(x.s, Date.now() + 5000)).added, 1);
  assert.equal(x.rows.facebook_posts.p_1.data.thumb, 'https://x.fbcdn.net/a.jpg');
  assert.equal(x.rows.facebook_posts.p_1.data.title, 'Kept');
});
test('a new image post is saved, a shared link is not', async () => {
  const x = setup([], [{ id: 'p_3', type: 'photo' }, { id: 'p_4', type: 'share' }, { id: 'p_5', type: 'cover_photo' }]);
  assert.equal((await refresh(x.s, Date.now() + 5000)).added, 1);
  assert.deepEqual(Object.keys(x.rows.facebook_posts), ['p_3']);
  assert.deepEqual(x.rows.facebook_posts.p_3.data.images, [{ id: '9', src: 'https://x.fbcdn.net/p.jpg' }]);
  assert.equal(x.rows.video_insights, undefined);
});
test('old image posts are brought in once, without touching videos', async () => {
  const x = setup(['p_1'], [{ id: 'p_1', type: 'video_inline' }, { id: 'p_3', type: 'photo' }]);
  x.rows.facebook_posts.p_3 = { data: { description: 'old', frames: 1 } };
  delete x.rows.sync_jobs[defaultPage + ':pictures'];
  assert.equal((await refresh(x.s, Date.now() + 5000)).added, 1);
  assert.equal(x.calls(), 3);
  assert.deepEqual(x.rows.facebook_posts.p_1.data, {});
  assert.deepEqual([x.rows.facebook_posts.p_3.data.description, x.rows.facebook_posts.p_3.data.frames], ['Hi', 1]);
  assert.ok(x.rows.sync_jobs[defaultPage + ':pictures'].data.completed);
  x.rows.sync_jobs.website.data.at = new Date(Date.now() - 3 * 60000).toISOString();
  await refresh(x.s, Date.now() + 5000);
  assert.equal(x.calls(), 5);
});
test('a post gives all its pictures, unless it has a video', () => {
  const photo = (id: string) => ({ type: 'photo', target: { id }, media: { image: { src: 's' + id } } });
  assert.deepEqual(imagesOf([{ type: 'album', subattachments: { data: [photo('1'), photo('2')] } }]).map(i => i.id), ['1', '2']);
  assert.deepEqual(imagesOf([{ type: 'album', subattachments: { data: [photo('1'), { type: 'video' }] } }]), []);
  assert.deepEqual(imagesOf(), []);
});

test('Reel figures are read, and empty counts mean zero', () => {
  assert.deepEqual(readStats({ fb_reels_total_plays: 200, blue_reels_play_count: 150, post_video_avg_time_watched: 4000, post_video_likes_by_reaction_type: { REACTION_LIKE: 5, REACTION_LOVE: 2 }, post_video_social_actions: { COMMENT: 3, SHARE: 1 } }),
    { plays: 200, views: 200, avgWatch: 4000, likes: 5, reactions: 7, comments: 3, shares: 1 });
  assert.deepEqual(readStats({ total_video_views: 0, total_video_reactions_by_type_total: {} }), { views: 0, likes: 0, reactions: 0 });
  assert.deepEqual(readStats({}), {});
});
test('a Reel that Facebook labels as a video gets its figures, even if one metric is retired', async () => {
  const x = setup([], [{ id: 'p_1', type: 'video_inline' }, { id: 'p_2', type: 'video_inline' }]);
  const base = globalThis.fetch;
  let insights = 0;
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    const u = new URL(url);
    if (!u.pathname.endsWith('/video_insights')) return base(url, init);
    insights++;
    const asked = u.searchParams.get('metric')!.split(',');
    if (asked.includes('blue_reels_play_count')) return Response.json({ error: { code: 100 } }, { status: 400 });
    const reel: Record<string, unknown> = { fb_reels_total_plays: 90, post_video_likes_by_reaction_type: { REACTION_LIKE: 4 }, post_video_social_actions: { COMMENT: 2, SHARE: 3 } };
    return Response.json({ data: asked.filter(m => m in reel).map(name => ({ name, values: [{ value: reel[name] }] })) });
  }) as typeof fetch;
  const job = await sync(x.s, 'stats');
  const { views, likes, reactions, comments } = x.rows.facebook_posts.p_2.data;
  assert.deepEqual({ views, likes, reactions, comments }, { views: 90, likes: 4, reactions: 4, comments: 2 });
  assert.deepEqual(job.denied, { blue_reels_play_count: '100' });
  assert.equal(insights, 12);
});
