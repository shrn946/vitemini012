import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { Store } from '../server/core.ts';
import { remind, save, saveGroups, sent } from '../server/shares.ts';

function fake() {
  const rows: Record<string, any> = {};
  const s = {
    owner: 'o',
    get: async (_: string, id: string) => rows[id] && { data: structuredClone(rows[id]) },
    put: async (_: string, data: any, id: string) => void (rows[id] = structuredClone(data))
  } as unknown as Store;
  // Only the filters the reminder uses.
  const db = { from: () => ({ select: () => {
    let before = '';
    const q: any = { like: () => q, eq: () => q, is: () => q, lte: (_: string, v: string) => (before = v, q), limit: async () => ({ data: Object.entries(rows).filter(([, d]) => d.waiting === 'yes' && !d.reminded && d.at <= before).map(([id, data]) => ({ owner: 'o', id, data })), error: null }) };
    return q;
  } }) } as unknown as Store['db'];
  return { s, db, rows };
}
const one = randomUUID(), two = randomUUID();
const share = (more: object = {}) => ({ id: randomUUID(), title: 'A video', link: 'https://theminigiggles.com/video/a-123456789', caption: 'Dekho', groups: [one, two], ...more });

test('a share waits until every chosen group is done', async () => {
  const { s } = fake(), v = share();
  assert.equal((await save(s, { share: v })).share.waiting, 'yes');
  assert.equal((await sent(s, { id: v.id, group: one })).share.waiting, 'yes');
  assert.equal((await sent(s, { id: v.id, group: two })).share.waiting, 'no');
});

test('a planned share is reminded once, and again if the message failed', async () => {
  const { s, db, rows } = fake(), v = share({ at: '2027-01-02T10:00:00.000Z' }), told: string[] = [];
  await save(s, { share: v });
  const run = (now: string, tell = async () => void told.push(v.id)) => remind(db, () => s, tell, new Date(now));
  assert.equal(await run('2027-01-02T09:00:00.000Z'), 0);
  assert.equal(await run('2027-01-02T10:05:00.000Z', async () => { throw Error('mail down'); }), 0);
  assert.equal(rows['share-' + v.id].reminded, undefined);
  assert.equal(await run('2027-01-02T10:10:00.000Z'), 1);
  assert.equal(await run('2027-01-02T10:25:00.000Z'), 0);
  assert.equal(told.length, 1);
});

test('only Facebook and WhatsApp group links are kept', async () => {
  const { s } = fake(), group = (app: string, url: string) => ({ groups: [{ id: one, app, name: 'Fun', url }] });
  await saveGroups(s, group('facebook', 'https://www.facebook.com/groups/123'));
  await saveGroups(s, group('whatsapp', ''));
  await assert.rejects(saveGroups(s, group('facebook', '')));
  await assert.rejects(saveGroups(s, group('facebook', 'javascript:alert(1)')));
  await assert.rejects(saveGroups(s, group('whatsapp', 'https://evil.example/x')));
});
