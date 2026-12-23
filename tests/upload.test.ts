import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { defaultPage as page, seal, type Store } from '../server/core.ts';
import { confirm, direct, release } from '../server/queue.ts';

process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString('base64');
process.env.META_GRAPH_API_VERSION = 'v0';
const id = '11111111-1111-4111-8111-111111111111', second = '22222222-2222-4222-8222-222222222222';
const input = { id, hash: 'a'.repeat(64), size: 5, name: 'x.mp4', title: 'Chai', description: '#MiniGiggles', again: false, confirmed: true };
const active = ['queued', 'sending', 'paused', 'verify', 'checking', 'uncertain'];

function setup(facebook: (path: string, body: string) => Response | Promise<Response>) {
  process.env.ENABLE_META_WRITES = 'true';
  delete process.env.VERCEL_ENV;
  const rows: Record<string, Record<string, any>> = { facebook_connections: { main: { data: { secret: seal({ pages: [{ id: page, access_token: 't' }] }) } } }, upload_queue: {} };
  const files = new Set([id, second].map(i => 'o/' + i));
  const from = (name: string) => {
    const t = rows[name] ??= {}, tests: ((r: any) => boolean)[] = [];
    let change: any;
    const value = (r: any, k: string) => k.startsWith('data->>') ? r.data[k.slice(7)] : r[k];
    const done = () => {
      const hit = Object.values(t).filter(r => tests.every(f => f(r)));
      if (change) hit.forEach(r => Object.assign(r, change));
      return { data: hit.map(r => ({ ...r })), count: hit.length, error: null };
    };
    const q: any = {
      select: () => q, limit: () => q, gte: () => q,
      update: (c: any) => (change = c, q),
      eq: (k: string, v: any) => (k !== 'owner' && tests.push(r => value(r, k) === v), q),
      in: (k: string, v: any[]) => (tests.push(r => v.includes(value(r, k))), q),
      insert: async (r: any) => t[r.id] || Object.values(t).some(o => o.data.hash === r.data.hash && active.includes(o.state)) ? { error: { code: '23505' } } : (t[r.id] = { ...r }, { error: null }),
      then: (ok: any, no: any) => Promise.resolve(done()).then(ok, no)
    };
    return q;
  };
  const storage = { from: () => ({
    list: async (_: string, { search }: any) => ({ data: files.has('o/' + search) ? [{ name: search, metadata: { size: 5 } }] : [] }),
    remove: async (p: string[]) => (p.forEach(f => files.delete(f)), { error: null }),
    createSignedUrl: async () => ({ data: { signedUrl: 'https://store/x' } })
  }) };
  const s = { owner: 'o', db: { from, storage }, get: async (t: string, i = 'main') => rows[t]?.[i], put: async (t: string, data: any, i: string = crypto.randomUUID()) => { (rows[t] ??= {})[i] = { data }; } } as unknown as Store;
  const sent: string[] = [];
  globalThis.fetch = (async (url: URL | string, init: any) => {
    const path = new URL(url).pathname, body = String(init?.body || '');
    sent.push(path + ' ' + body);
    return facebook(path, body);
  }) as typeof fetch;
  return { s, rows, files, sent };
}
const works = (path: string, body: string) => Response.json(path.endsWith('/published_posts') ? { data: [{ id: page + '_7', created_time: 'c', permalink_url: 'u', attachments: { data: [{ target: { id: '77' } }] } }] }
  : body.includes('start') ? { video_id: '77', upload_url: 'https://rupload.facebook.com/x' } : { success: true });
const refuse = (code: number) => Response.json({ error: { code } }, { status: 400 });

test('a file is sent once, confirmed on the Page and removed from storage', async () => {
  const x = setup(works);
  assert.equal((await direct(x.s, input)).state, 'verify');
  assert.ok(x.sent.at(-1)!.includes('PUBLISHED'));
  await assert.rejects(direct(x.s, { ...input, id: second }), /Already being uploaded/);
  assert.deepEqual([...x.files], ['o/' + id]);
  assert.deepEqual(await confirm(x.s, { id }), { state: 'published', message: 'Verified on Facebook', post: page + '_7' });
  assert.equal(x.files.size, 0);
  assert.equal(x.rows.video_matches, undefined);
});
test('a published file needs Upload again', async () => {
  const x = setup(works);
  await direct(x.s, input);
  await confirm(x.s, { id });
  await assert.rejects(direct(x.s, { ...input, id: second }), /Already uploaded/);
  x.files.add('o/' + second);
  assert.equal((await direct(x.s, { ...input, id: second, again: true })).state, 'verify');
});
test('nothing is sent with writes off, without confirmation or with an incomplete file', async () => {
  const x = setup(works);
  await assert.rejects(direct(x.s, { ...input, confirmed: false }));
  await assert.rejects(direct(x.s, { ...input, size: 6 }), /Storage verification failed/);
  process.env.ENABLE_META_WRITES = '';
  await assert.rejects(direct(x.s, input), /Publishing and edits disabled/);
  assert.equal(x.sent.length, 0);
});
test('a refusal can be tried again', async () => {
  const x = setup((path, body) => body.includes('PUBLISHED') ? refuse(200) : works(path, body));
  const r = await direct(x.s, input);
  assert.equal(r.state, 'failed');
  assert.match(r.message, /nothing was published.*\(200\)/);
  assert.equal(x.files.has('o/' + id), false);
  assert.equal((await direct(x.s, { ...input, id: second })).state, 'failed');
});
test('after a timeout the file stays blocked until the person has looked', async () => {
  const x = setup((path, body) => { if (body.includes('PUBLISHED')) throw new DOMException('slow', 'TimeoutError'); return works(path, body); });
  assert.equal((await direct(x.s, input)).state, 'uncertain');
  await assert.rejects(direct(x.s, { ...input, id: second }), /Already being uploaded/);
  await assert.rejects(release(x.s, { id }));
  await release(x.s, { id, confirmed: true });
  assert.equal(x.rows.upload_queue[id].state, 'cancelled');
  assert.equal(x.files.has('o/' + id), false);
});
