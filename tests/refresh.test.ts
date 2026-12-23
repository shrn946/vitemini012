import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { defaultPage, reveal, seal, type Store } from '../server/core.ts';
import { refresh } from '../server/meta.ts';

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
  const rows: Record<string, Record<string, any>> = { facebook_connections: { main: { data: { secret: seal({ pages }) } } }, facebook_posts: Object.fromEntries(saved.map(id => [id, { data: {} }])), sync_jobs: {} };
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
    select: () => ({ eq: () => ({ in: async (_: string, ids: string[]) => ({ data: ids.filter(i => rows[name][i]), error: null }) }) })
  });
  const s = { owner: 'o', db: { from: table }, get: async (t: string, id = 'main') => rows[t]?.[id], put: async (t: string, data: any, id: string) => { (rows[t] ??= {})[id] = { data }; } } as unknown as Store;
  let calls = 0;
  globalThis.fetch = (async (url: string) => {
    calls++;
    const path = new URL(url).pathname;
    return Response.json(path.endsWith('/published_posts')
      ? { data: posts.map(p => ({ id: p.id, message: 'Hi', created_time: 'x', permalink_url: 'u', attachments: { data: [{ type: p.type, target: { id: '9' } }] } })) }
      : path.endsWith('/video_insights') ? { data: [] } : { length: 5 });
  }) as typeof fetch;
  return { s, rows, calls: () => calls };
}

test('opening the website brings in a new Facebook video, at most every five minutes', async () => {
  const x = setup(['p_1'], [{ id: 'p_2', type: 'video_inline' }, { id: 'p_1', type: 'video_inline' }]);
  assert.equal((await refresh(x.s, Date.now() + 5000)).added, 2);
  assert.equal(x.rows.facebook_posts.p_2.data.page, defaultPage);
  const before = x.calls();
  assert.equal((await refresh(x.s, Date.now() + 5000)).added, 0);
  assert.equal(x.calls(), before);
  x.rows.sync_jobs.website.data.at = new Date(Date.now() - 6 * 60000).toISOString();
  assert.equal((await refresh(x.s, Date.now() + 5000)).added, 0);
  assert.equal(x.calls(), before + 1);
});
test('a new photo post does not start a sync', async () => {
  const x = setup([], [{ id: 'p_3', type: 'photo' }]);
  assert.equal((await refresh(x.s, Date.now() + 5000)).added, 0);
  assert.equal(x.calls(), 1);
});
