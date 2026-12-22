import test from 'node:test';
import assert from 'node:assert/strict';
import { seal, open, writes, type Store } from '../server/core.ts';
import { processJob } from '../server/queue.ts';
import { randomBytes } from 'node:crypto';
test('OAuth state is confidential and changes are rejected', () => {
  process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString('base64');
  const payload = {
    owner: 'test-user',
    expires: 123
  };
  const token = seal(payload);
  assert.deepEqual(open(token), payload);
  const bytes = Buffer.from(token, 'base64url');
  bytes[16] ^= 1;
  assert.throws(() => open(bytes.toString('base64url')));
});
test('writes are opt-in and unavailable in previews', () => {
  delete process.env.ENABLE_META_WRITES;
  assert.throws(writes);
  process.env.ENABLE_META_WRITES = 'true';
  process.env.VERCEL_ENV = 'preview';
  assert.throws(writes);
  delete process.env.ENABLE_META_WRITES;
});
test('uncertain verification never returns to the send queue', async () => {
  let state = '';
  const chain = {
    eq: () => chain
  };
  const db = {
    from: () => ({
      update: (v: any) => {
        state = v.state;
        return chain;
      }
    })
  };
  const store = {
    db,
    put: async () => {}
  } as unknown as Store;
  await processJob(store, {
    id: '1',
    state: 'checking',
    data: {
      title: 'test'
    }
  });
  assert.equal(state, 'uncertain');
});
