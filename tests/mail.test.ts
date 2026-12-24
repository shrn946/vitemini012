import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { letter } from '../server/letter.ts';
import site from '../api/site.ts';
import contactApi from '../api/contact.ts';
import { contact, leaveLink, leaving, removeSubscriber, sendAll, welcome, subscribers, test as trial } from '../server/mail.ts';
// The database client asks for a WebSocket, which Node 20 lacks.
(globalThis as any).WebSocket ??= class {};
const real = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = real;
  delete process.env.RESEND_API_KEY;
});
// A small Resend that keeps contacts, one list and broadcasts.
function fake(contacts: any[], { member = [] as string[], fail = (_: string, __: any): any => null } = {}) {
  process.env.RESEND_API_KEY = 'test';
  const inside = new Set(member), broadcasts: any[] = [], mails: any[] = [], calls: string[] = [];
  let segments: any[] = member.length ? [{ id: 's', name: 'MiniGiggles subscribers' }] : [];
  globalThis.fetch = (async (url: string, { method, body }: any) => {
    const { pathname: path, searchParams: q } = new URL(url), b = body && JSON.parse(body);
    calls.push(method + ' ' + path);
    const no = fail(method + ' ' + path, b);
    if (no) return Response.json(no, { status: no.status });
    const page = (all: any[]) => {
      const start = q.get('after') ? all.findIndex(x => x.id === q.get('after')) + 1 : 0, n = Number(q.get('limit'));
      return Response.json({ data: all.slice(start, start + n), has_more: start + n < all.length });
    };
    if (method === 'GET') return page(path === '/segments' ? segments : path === '/contacts' ? contacts : path === '/broadcasts' ? broadcasts : contacts.filter(c => inside.has(c.id)));
    if (path === '/segments') segments = [{ id: 's', name: b.name }];
    else if (path === '/broadcasts') broadcasts.push({ id: 'b' + broadcasts.length, status: 'sent', ...b });
    else if (path === '/emails') mails.push(b);
    else if (path === '/contacts') {
      contacts.push({ id: 'c-' + b.email, unsubscribed: false, email: b.email });
      inside.add('c-' + b.email);
    } else {
      const [, , id, sub] = path.split('/');
      if (method === 'POST') inside.add(id);
      else if (sub) inside.delete(id);
      else contacts.splice(contacts.findIndex(c => c.email === decodeURIComponent(id)), 1);
    }
    return Response.json({ id: 's' });
  }) as any;
  return { contacts, inside, broadcasts, mails, calls };
}
function store(emails: string[], code = '') {
  const gone: string[] = [];
  const query: any = { select: () => query, order: () => query, range: async (a: number, z: number) => code ? { error: { code } } : { data: emails.map(email => ({ email, created_at: '2026-12-24' })).slice(a, z + 1) }, delete: () => ({ eq: async (_: string, email: string) => (gone.push(email), {}) }) };
  return { s: { db: { from: () => query } } as any, gone };
}
const mail = { subject: 'Hello', text: 'New videos', videos: 0 };
test('an email is safe, keeps its links and holds the unsubscribe link', () => {
  const html = letter('A <b>', 'Hi <script> {{{contact.email}}}\nsee https://a.com/x?a=1&b=2.\n\nBye', [{ id: '1_122000000000421310', title: 'Cat "x"', page: '/video/cat-1' }], '{{{RESEND_UNSUBSCRIBE_URL}}}');
  assert.ok(!html.includes('<script>') && !html.includes('{{{contact'));
  assert.ok(html.includes('href="https://a.com/x?a=1&#38;b=2"') && html.includes('</a>.</p>'));
  assert.ok(html.includes('href="{{{RESEND_UNSUBSCRIBE_URL}}}"') && html.includes('https://theminigiggles.com/video/cat-1'));
});
test('sending copies the list, leaves unsubscribed people alone and drops deleted ones', async () => {
  const r = fake([{ id: '1', email: 'Old@x.y', unsubscribed: true }, { id: '2', email: 'gone@x.y', unsubscribed: false }], { member: ['2'] });
  assert.deepEqual(await sendAll(store(['new@x.y', 'old@x.y']).s, mail), { left: 0, sent: 1, refused: 0 });
  assert.deepEqual([...r.inside].sort(), ['1', 'c-new@x.y']);
  assert.equal(r.contacts[0].unsubscribed, true);
  assert.equal(r.broadcasts.length, 1);
  assert.ok(r.broadcasts[0].send && r.broadcasts[0].segment_id === 's' && r.broadcasts[0].html.includes('{{{RESEND_UNSUBSCRIBE_URL}}}'));
});
test('the same email does not go out twice on one day', async () => {
  const r = fake([]), { s } = store(['a@x.y']);
  await sendAll(s, mail);
  await assert.rejects(sendAll(s, mail), /^Error: Already sent today/);
  assert.equal(r.broadcasts.length, 1);
  await sendAll(s, { ...mail, text: 'Other' });
  assert.equal(r.broadcasts.length, 2);
});
test('nothing is sent before the whole list is copied, or to nobody', async () => {
  const r = fake([]);
  assert.deepEqual(await sendAll(store(['a@x.y', 'b@x.y']).s, mail, 0), { left: 2 });
  await assert.rejects(sendAll(store([]).s, mail), /No subscribers/);
  assert.equal(r.broadcasts.length, 0);
});
test('more than one page of contacts is read', async () => {
  const emails = Array.from({ length: 250 }, (_, i) => 'p' + i + '@x.y');
  const r = fake(emails.map((email, i) => ({ id: 'i' + i, email, unsubscribed: false })), { member: emails.map((_, i) => 'i' + i) });
  assert.equal((await sendAll(store(emails).s, mail)).sent, 250);
  assert.ok(!r.calls.some(c => c.startsWith('POST /contacts')));
});
test('one refused address does not stop the others, a refused key does', async () => {
  const bad = fake([], { fail: (call, b) => call === 'POST /contacts' && b.email === 'bad@x' ? { status: 422, name: 'validation_error', message: 'Invalid `email` field' } : null });
  assert.deepEqual(await sendAll(store(['bad@x', 'ok@x.y']).s, mail), { left: 0, sent: 1, refused: 1 });
  assert.equal(bad.broadcasts.length, 1);
  const key = fake([], { fail: () => ({ status: 401, name: 'restricted_api_key', message: 'This API key is restricted to only send emails.' }) });
  await assert.rejects(sendAll(store(['a@x.y']).s, mail), /Full access/);
  assert.equal(key.broadcasts.length, 0);
  const seen = await subscribers(store(['a@x.y']).s);
  assert.ok(seen.people.length === 1 && /Full access/.test(seen.problem!));
});
test('a lost answer is never repeated by itself', async () => {
  const r = fake([]), inner = globalThis.fetch;
  let tries = 0;
  globalThis.fetch = (async (url: string, o: any) => {
    if (o.method === 'POST' && url.endsWith('/broadcasts')) {
      tries++;
      throw Error('lost');
    }
    return inner(url, o);
  }) as any;
  await assert.rejects(sendAll(store(['a@x.y']).s, mail), /^Error: Cannot tell/);
  assert.deepEqual([tries, r.broadcasts.length], [1, 0]);
});
test('the list works without a key, and a missing table is explained', async () => {
  assert.deepEqual(await subscribers(store(['a@x.y']).s), { ready: false, problem: undefined, sent: [], people: [{ email: 'a@x.y', joined: '2026-12-24', unsubscribed: false }] });
  await assert.rejects(subscribers(store([], 'PGRST205').s), /^Error: Database table .* 003_visitors/);
});
test('deleting removes the address in both places, and stays when Resend fails', async () => {
  const { s, gone } = store([]), r = fake([{ id: '1', email: 'a+b@x.y', unsubscribed: false }]);
  await removeSubscriber(s, { email: 'a+b@x.y' });
  assert.deepEqual([r.contacts.length, gone], [0, ['a+b@x.y']]);
  fake([], { fail: () => ({ status: 404, message: 'Contact not found' }) });
  await removeSubscriber(s, { email: 'c@x.y' });
  fake([], { fail: () => ({ status: 500 }) });
  await assert.rejects(removeSubscriber(s, { email: 'd@x.y' }));
  assert.deepEqual(gone, ['a+b@x.y', 'c@x.y']);
});
test('a welcome email goes to the new address, with an unsubscribe link that only fits that address', async () => {
  process.env.TOKEN_ENCRYPTION_KEY = 'k';
  const r = fake([]);
  const db = (count: number, error?: object) => ({ from: () => ({ select: () => ({ gte: async () => ({ count, error }), eq: () => ({ limit: async () => ({ data: [] }) }) }) }) }) as any;
  assert.equal(await welcome(db(1), 'a@x.y'), true);
  assert.deepEqual([r.mails[0].to, r.mails[0].subject], [['a@x.y'], 'Welcome to MiniGiggles!']);
  assert.ok(r.mails[0].html.includes(leaveLink('a@x.y')) && r.mails[0].headers['List-Unsubscribe'] === `<${leaveLink('a@x.y')}>`);
  assert.equal(await welcome(db(51), 'b@x.y'), false);
  assert.equal(await welcome(db(0, {}), 'b@x.y'), false);
  delete process.env.RESEND_API_KEY;
  assert.equal(await welcome(db(1), 'b@x.y'), false);
  assert.equal(r.mails.length, 1);
  const token = leaveLink('a@x.y').split('leave=')[1];
  assert.equal(leaving(token), 'a@x.y');
  for (const bad of ['', '.', token + 'x', Buffer.from('b@x.y').toString('base64url') + '.' + token.split('.')[1]]) assert.equal(leaving(bad), null);
});
test('signing up twice sends one welcome email, a failed one keeps the address, and leaving asks first', async () => {
  Object.assign(process.env, { TOKEN_ENCRYPTION_KEY: 'k', VITE_SUPABASE_URL: 'https://db.test', SUPABASE_SERVICE_ROLE_KEY: 's' });
  const r = fake([]), mailer = globalThis.fetch, rows = new Set<string>();
  let broken = false;
  globalThis.fetch = (async (url: any, o: any) => {
    const u = new URL(String(url));
    if (u.host !== 'db.test') return broken ? Response.json({ message: 'no' }, { status: 500 }) : mailer(String(url), o);
    if (u.pathname.endsWith('/facebook_connections')) return Response.json([]);
    if (o.method === 'HEAD') return new Response(null, { headers: { 'content-range': '*/' + rows.size } });
    if (o.method === 'DELETE') return rows.delete(u.searchParams.get('email')!.slice(3)), new Response(null, { status: 204 });
    const { email } = JSON.parse(o.body), fresh = !rows.has(email);
    rows.add(email);
    return Response.json(fresh ? [{ email }] : [], { status: 201 });
  }) as any;
  const ask = async (method: string, url: string, body?: object) => {
    let status = 0, text = '';
    await site({ method, url, body } as any, { writeHead: (n: number) => (status = n), end: (s: string) => (text = s), setHeader() {} } as any);
    return [status, text] as const;
  };
  const log = console.error;
  console.error = () => {};
  try {
    for (let i = 0; i < 2; i++) assert.equal((await ask('POST', '/api/site', { email: 'A@x.y ', website: '' }))[0], 200);
    assert.deepEqual(r.mails.map(m => m.to[0]), ['a@x.y']);
    await ask('POST', '/api/site', { email: 'bot@x.y', website: 'x' });
    broken = true;
    assert.equal((await ask('POST', '/api/site', { email: 'c@x.y' }))[0], 200);
    assert.deepEqual([...rows], ['a@x.y', 'c@x.y']);
  } finally {
    console.error = log;
  }
  const link = leaveLink('a@x.y').replace('https://theminigiggles.com', '');
  assert.match((await ask('GET', link))[1], /Stop our emails/);
  assert.ok(rows.has('a@x.y'));
  assert.match((await ask('POST', link))[1], /You are unsubscribed/);
  assert.ok(!rows.has('a@x.y'));
  assert.equal((await ask('POST', link + 'x'))[0], 400);
});
test('the contact form reaches our inbox, with limits, and a failed one can be sent again', async () => {
  Object.assign(process.env, { TOKEN_ENCRYPTION_KEY: 'k' });
  const r = fake([]);
  let rows: string[] = [];
  const db = () => ({
    from: (table: string) => table === 'facebook_connections'
      ? { select: () => ({ eq: () => ({ limit: async () => ({ data: [{ owner: 'o' }] }) }) }) }
      : {
        insert: async ({ id, data }: any) => (assert.ok(!JSON.stringify([id, data]).includes('a@x.com')), rows.push(id), {}),
        delete: () => ({ eq: () => ({ eq: async (_: string, id: string) => (rows = rows.filter(x => x !== id), {}) }) }),
        select: () => ({ eq: () => ({ like: (_: string, p: string) => ({ gte: async () => ({ count: rows.filter(x => x.startsWith(p.slice(0, -1))).length }) }) }) })
      }
  }) as any;
  const good = { name: 'Sana', email: 'a@x.com', topic: 'A question', message: 'Hi <b>\nسلام', website: '' };
  assert.equal(await contact(db, good), 'sent');
  assert.deepEqual([r.mails[0].to, r.mails[0].reply_to, r.mails[0].subject, r.mails[0].html], [['hello@theminigiggles.com'], 'a@x.com', 'Contact form: A question (Sana)', undefined]);
  assert.ok(r.mails[0].text.includes(good.message));
  for (const bad of [undefined, {}, { ...good, message: ' ' }, { ...good, email: 'a@x.com,b@x.com' }, { ...good, name: 'a\nBcc: b@x.com' }, { ...good, message: 'x'.repeat(4001) }, { ...good, name: ['x'] }]) assert.equal(await contact(db, bad), 'invalid');
  assert.equal(await contact(db, { ...good, website: 'x' }), 'sent');
  assert.deepEqual([r.mails.length, rows.length], [1, 1]);
  await contact(db, good);
  await contact(db, { ...good, email: 'A@x.com' });
  assert.equal(await contact(db, good), 'busy');
  assert.deepEqual([r.mails.length, rows.length], [3, 3]);
  for (let i = 0; i < 27; i++) assert.equal(await contact(db, { ...good, email: i + '@x.com' }), 'sent');
  assert.equal(await contact(db, { ...good, email: 'last@x.com' }), 'busy');
  rows = [];
  fake([], { fail: () => ({ status: 500, message: 'no' }) });
  await assert.rejects(contact(db, good));
  assert.equal(rows.length, 0);
  delete process.env.RESEND_API_KEY;
  await assert.rejects(contact(db, good), /Configure RESEND/);
});
test('the contact form refuses bots, and lets people pass when the bot check is down', async () => {
  const context = Symbol.for('@vercel/request-context'), log = console.error, warn = console.warn, mode = process.env.NODE_ENV;
  (globalThis as any)[context] = { get: () => ({ headers: { 'x-vercel-oidc-token': 't' }, url: 'https://x.com/api/contact', mutateResponseHeadersBeforeFlush() {} }) };
  process.env.NODE_ENV = 'production';
  console.error = console.warn = () => {};
  const ask = async (answer: () => Response) => {
    globalThis.fetch = (async () => answer()) as any;
    let status = 0;
    await contactApi({ method: 'POST', body: {} } as any, { writeHead: (n: number) => (status = n), end() {} } as any);
    return status;
  };
  try {
    assert.equal(await ask(() => Response.json({ isBot: true })), 403);
    // An empty form that passes the check is refused for its content.
    assert.equal(await ask(() => Response.json({ isBot: false })), 400);
    assert.equal(await ask(() => { throw Error('down'); }), 400);
  } finally {
    delete (globalThis as any)[context];
    if (mode === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = mode;
    console.error = log;
    console.warn = warn;
  }
});
test('a test goes only to the signed-in person', async () => {
  const r = fake([]);
  await trial(store(['a@x.y']).s, mail, 'me@x.y');
  assert.deepEqual([r.mails[0].to, r.mails[0].subject, r.broadcasts.length], [['me@x.y'], '[Test] Hello', 0]);
  await assert.rejects(trial(store([]).s, { ...mail, subject: ' ' }, 'me@x.y'), /^Error: Missing subject/);
});
