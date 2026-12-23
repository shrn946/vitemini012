import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { defaultPage as page, seal, type Store } from '../server/core.ts';
import { comments, log, publish, stats } from '../server/comments.ts';
import { drafts, ideas } from '../server/ai.ts';

process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString('base64');
process.env.META_GRAPH_API_VERSION = 'v0';
process.env.GEMINI_API_KEY = 'k';
const post = page + '_1', id = '11111111-1111-4111-8111-111111111111';
const input = { id, post, message: 'Mazay ka tha!', confirmed: true };

function setup(reply: (path: string, init: any) => any) {
  process.env.ENABLE_META_WRITES = 'true';
  delete process.env.VERCEL_ENV;
  const rows: Record<string, Record<string, any>> = {
    facebook_connections: { main: { data: { secret: seal({ pages: [{ id: page, name: 'MiniGiggles', access_token: 'secret' }] }) } } },
    facebook_posts: { [post]: { data: { source: 'Graph', page, url: 'https://facebook.com/x', title: 'Hi' } }, '5_1': { data: { source: 'Graph', page: '5' } } },
    scheduled_posts: { queued: { data: { kind: 'Reel', state: 'published', page } } }
  };
  const table = (name: string) => ({
    insert: async ({ id, data }: any) => rows[name][id] ? { error: { code: '23505' } } : (rows[name][id] = { data }, { error: null }),
    select: () => {
      const want: [string, string][] = [];
      const q: any = {
        eq: (k: string, v: string) => (k.startsWith('data->>') && want.push([k.slice(7), v]), q),
        order: () => q,
        limit: async () => ({ data: Object.entries(rows[name]).filter(([, r]) => want.every(([k, v]) => r.data[k] === v)).map(([id, r]) => ({ id, data: r.data })), error: null })
      };
      return q;
    }
  });
  const s = { owner: 'o', db: { from: table }, get: async (t: string, i = 'main') => rows[t]?.[i], put: async (t: string, data: any, i: string = crypto.randomUUID()) => { rows[t][i] = { data }; } } as unknown as Store;
  const sent: [string, any][] = [];
  globalThis.fetch = (async (url: string, init: any) => {
    const path = new URL(url).pathname.replace('/v0/', '');
    sent.push([path, init]);
    return reply(path, init);
  }) as typeof fetch;
  return { s, sent, saved: rows.scheduled_posts };
}
const refuse = (code: number, status = 400) => () => Response.json({ error: { code } }, { status });

test('a comment is posted once as the Page and kept in the history', async () => {
  const x = setup(() => Response.json({ id: '1_9' }));
  await publish(x.s, input);
  assert.equal(x.sent[0][0], post + '/comments');
  assert.equal(x.sent[0][1].method, 'POST');
  assert.equal(x.sent[0][1].headers.Authorization, 'Bearer secret');
  assert.equal(x.saved[id].data.state, 'published');
  assert.equal(x.saved[id].data.comment, '1_9');
  await assert.rejects(publish(x.s, input), /^Error: Already sent/);
  assert.equal(x.sent.length, 1);
});
test('a reply goes to the comment, not the post', async () => {
  const x = setup(() => Response.json({ id: '1_10' }));
  await publish(x.s, { ...input, reply: '1_9' });
  assert.equal(x.sent[0][0], '1_9/comments');
});
test('nothing is sent without confirmation, with writes off, or for a post of another Page', async () => {
  const x = setup(() => Response.json({ id: 'no' }));
  await assert.rejects(publish(x.s, { ...input, confirmed: false }));
  await assert.rejects(publish(x.s, { ...input, message: '  ' }));
  await assert.rejects(publish(x.s, { ...input, post: '5_1' }), /Invalid Page post/);
  process.env.ENABLE_META_WRITES = '';
  await assert.rejects(publish(x.s, input), /Publishing and edits disabled/);
  assert.equal(x.sent.length, 0);
});
test('a refusal, a Facebook fault and a timeout are recorded for what they are', async () => {
  let x = setup(refuse(200));
  await assert.rejects(publish(x.s, input), /Missing permission/);
  assert.equal(x.saved[id].data.state, 'failed');
  x = setup(refuse(2, 500));
  await assert.rejects(publish(x.s, input), /Cannot confirm/);
  assert.equal(x.saved[id].data.state, 'uncertain');
  x = setup(() => { throw new DOMException('slow', 'TimeoutError'); });
  await assert.rejects(publish(x.s, input), /Cannot confirm/);
  assert.equal(x.saved[id].data.state, 'uncertain');
  assert.equal(x.sent.length, 1);
});
test('comments are read with the next page and our own ones marked', async () => {
  const x = setup(() => Response.json({ data: [{ id: '1_2', message: 'Wah', from: { id: page, name: 'M' }, like_count: 3, comment_count: 0 }, { id: '1_3' }], paging: { next: 'u', cursors: { after: 'abc' } } }));
  const r = await comments(x.s, { id: post });
  assert.equal(r.next, 'abc');
  assert.deepEqual(r.comments.map((c: any) => [c.mine, c.open, c.message]), [[true, true, 'Wah'], [false, true, '']]);
  const y = setup(refuse(10));
  await assert.rejects(comments(y.s, { id: post }), /Missing permission/);
});
test('likes and replies are refreshed for published comments only', async () => {
  const x = setup(path => path === '1_9' ? Response.json({ like_count: 4, comment_count: 2 }) : Response.json({ error: { code: 100 } }, { status: 400 }));
  x.saved.a = { data: { kind: 'comment', state: 'published', page, comment: '1_9' } };
  x.saved.b = { data: { kind: 'comment', state: 'published', page, comment: '1_8' } };
  await log(x.s, { url: 'https://www.facebook.com/reel/1', message: 'Hi' });
  await assert.rejects(log(x.s, { url: 'javascript:alert(1)', message: 'Hi' }));
  assert.deepEqual(await stats(x.s), { updated: 1, total: 2 });
  assert.equal(x.saved.a.data.likes, 4);
  assert.equal(x.sent.length, 2);
});
test('AI answers are checked before they are shown', async () => {
  const engine = { provider: 'Gemini', model: 'm', language: 'Roman Urdu' };
  const say = (t: string) => setup(() => Response.json({ candidates: [{ content: { parts: [{ text: t }] } }] }));
  say('```json\n{"comments":["Wah!"]}\n```');
  assert.deepEqual(await drafts({ ...engine, tone: 'Funny', video: 'V', other: false }), { comments: ['Wah!'] });
  say('{"ideas":[{"title":"x"}]}');
  await assert.rejects(ideas({ ...engine, topic: '', saved: [], best: [] }), /AI output incomplete/);
  say('sorry');
  await assert.rejects(drafts({ ...engine, tone: 'Funny', video: 'V', other: true }), /AI output incomplete/);
});
