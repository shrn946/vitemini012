import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { defaultPage, seal, type Store } from '../server/core.ts';
import { checkGone, goneJob } from '../server/gone.ts';
process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString('base64');
process.env.META_GRAPH_API_VERSION = 'v0';
const day = (n: number) => new Date(Date.UTC(2026, 0, n)).toISOString().replace('.000Z', '+0000');
// `saved` is our list, `listed` what Facebook lists, `exists` what it answers for a single post. Facebook gives two posts per page here.
function setup(saved: Record<string, object>, listed: Record<string, string>, alone: Record<string, number> = {}) {
  const rows: Record<string, Record<string, any>> = {
    facebook_connections: { main: { data: { secret: seal({ pages: [{ id: defaultPage, name: 'M', access_token: 'b' }] }) } } },
    facebook_posts: Object.fromEntries(Object.entries(saved).map(([id, data]) => [id, { data }])), sync_jobs: {}
  };
  const query = () => {
    let list = Object.entries(rows.facebook_posts).map(([id, r]) => ({ id, data: r.data }));
    const q: any = {
      eq: () => q,
      gt: (_: string, v: string) => (list = list.filter(r => r.data.published > v), q),
      lte: (_: string, v: string) => (list = list.filter(r => r.data.published <= v), q),
      lt: (_: string, v: string) => (list = list.filter(r => r.data.published < v), q),
      is: () => (list = list.filter(r => !r.data.deleted), q),
      not: () => (list = list.filter(r => r.data.video), q),
      order: () => (list.sort((a, b) => b.data.published.localeCompare(a.data.published)), q),
      limit: async (n: number) => ({ data: list.slice(0, n), error: null })
    };
    return q;
  };
  const s = { owner: 'o', db: { from: () => ({ select: query }) }, get: async (t: string, id = 'main') => rows[t]?.[id], put: async (t: string, data: any, id: string) => { (rows[t] ??= {})[id] = { data }; } } as unknown as Store;
  const asked: string[] = [];
  globalThis.fetch = (async (url: string) => {
    const u = new URL(url), id = u.pathname.split('/').at(-1)!;
    if (id === 'published_posts') {
      const until = Number(u.searchParams.get('until') || 1e12);
      const all = Object.entries(listed).filter(([, at]) => Date.parse(at) / 1000 <= until).sort((a, b) => b[1].localeCompare(a[1]));
      return Response.json({ data: all.slice(0, 2).map(([id, created_time]) => ({ id, created_time })), ...(all.length > 2 ? { paging: { next: 'x' } } : {}) });
    }
    asked.push(id);
    return alone[id] ? Response.json({ error: { code: alone[id] } }, { status: 400 }) : Response.json({ id });
  }) as typeof fetch;
  return { s, rows, asked, deleted: () => Object.entries(rows.facebook_posts).filter(([, r]) => r.data.deleted).map(([id]) => id) };
}
const later = () => Date.now() + 5000;
test('a video deleted on Facebook leaves the website and is kept in the history', async () => {
  const x = setup({ p_1: { published: day(1) }, p_2: { published: day(2), title: 'Twice' }, p_3: { published: day(3) } }, { p_1: day(1), p_3: day(3) }, { p_2: 100 });
  assert.equal(await checkGone(x.s, later()), 1);
  assert.deepEqual(x.deleted(), ['p_2']);
  assert.equal(x.rows.deleted_history.p_2.data.title, 'Twice');
  assert.equal(await checkGone(x.s, later()), 0);
});
test('a video stays when Facebook still has it, refuses access, has a fault or lists nothing', async () => {
  const saved = { p_1: { published: day(1) }, p_2: { published: day(2) }, p_3: { published: day(3) } }, listed = { p_1: day(1), p_3: day(3) };
  for (const code of [0, 10, 190]) {
    const x = setup(saved, listed, { p_2: code });
    assert.equal(await checkGone(x.s, later()), 0);
    assert.deepEqual([x.asked, x.deleted()], [['p_2'], []], String(code));
  }
  const empty = setup(saved, {}, { p_1: 100, p_2: 100, p_3: 100 });
  assert.equal(await checkGone(empty.s, later()), 0);
  assert.deepEqual(empty.asked, []);
});
test('older videos have their turn, one group each time, and then it starts again', async () => {
  const saved = Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map(n => ['p_' + n, { published: day(n) }]));
  const x = setup(saved, Object.fromEntries([2, 3, 4, 5, 6, 7].map(n => ['p_' + n, day(n)])), { p_1: 100 });
  let runs = 0;
  while (!x.deleted().length && runs < 9) { await checkGone(x.s, later()); runs++; }
  assert.deepEqual(x.deleted(), ['p_1']);
  assert.ok(runs > 1 && runs < 7, String(runs));
  assert.equal(x.rows.sync_jobs[goneJob(defaultPage)].data.before, undefined);
});
test('a restored video comes back, one deleted in the admin app does not, and a brand new one is left alone', async () => {
  const x = setup({ p_1: { published: day(1), deleted: true, gone: 'x', title: 'Back' }, p_2: { published: day(2), deleted: true }, p_3: { published: new Date().toISOString() } }, { p_1: day(1), p_2: day(2) }, { p_3: 100 });
  assert.equal(await checkGone(x.s, later()), 1);
  assert.deepEqual(x.rows.facebook_posts.p_1.data, { published: day(1), title: 'Back' });
  assert.deepEqual([x.deleted(), x.asked], [['p_2'], ['p_1']]);
});
test('a deleted Reel goes although Facebook still lists its post, and comes back only when the video does', async () => {
  const saved = Object.fromEntries([1, 2, 3].map(n => ['p_' + n, { published: day(n), video: '90' + n }])), alone: Record<string, number> = { 902: 100 };
  const x = setup(saved, { p_1: day(1), p_2: day(2), p_3: day(3) }, alone);
  assert.equal(await checkGone(x.s, later()), 1);
  assert.deepEqual(x.deleted(), ['p_2']);
  assert.equal(await checkGone(x.s, later()), 0);
  delete alone['902'];
  assert.equal(await checkGone(x.s, later()), 1);
  assert.deepEqual(x.deleted(), []);
});
test('videos stay when none of them can be read, or when Facebook refuses for another reason', async () => {
  const saved = Object.fromEntries([1, 2, 3].map(n => ['p_' + n, { published: day(n), video: '90' + n }])), listed = { p_1: day(1), p_2: day(2), p_3: day(3) };
  for (const alone of [{ 901: 100, 902: 100, 903: 100 }, { 902: 10 }, { 902: 190 }]) {
    const x = setup(saved, listed, alone as Record<string, number>);
    assert.equal(await checkGone(x.s, later()), 0);
    assert.deepEqual(x.deleted(), []);
  }
});
test('every older video is asked about in turn', async () => {
  const n = Array.from({ length: 55 }, (_, i) => i + 1);
  const x = setup(Object.fromEntries(n.map(i => ['p_' + i, { published: day(i), video: String(900 + i) }])), Object.fromEntries(n.map(i => ['p_' + i, day(i)])), { 901: 100 });
  for (let i = 0; i < 4; i++) await checkGone(x.s, later());
  assert.deepEqual(x.deleted(), ['p_1']);
  assert.equal(new Set(x.asked).size, 55);
});
