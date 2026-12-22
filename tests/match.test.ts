import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, defaults, dhash, engagement, findMatches, performanceRule } from '../src/match.ts';
const frames = Array.from({
  length: 5
}, (_, i) => '10'.repeat(30) + i.toString(2).padStart(4, '0'));
const a = {
  id: 'a',
  duration: 10,
  width: 1080,
  height: 1920,
  frames,
  name: 'Comedy.mp4'
};
test('identical bytes override metadata', () => assert.equal(compare({
  ...a,
  hash: 'a'
}, {
  id: 'b',
  hash: 'a'
}).score, 100));
test('renamed and resized', () => assert.ok(compare(a, {
  ...a,
  width: 540,
  height: 960,
  name: 'new.mov'
}).score >= 95));
test('lossy frame changes still produce a candidate', () => assert.ok(compare(a, {
  ...a,
  frames: frames.map(f => '00' + f.slice(2))
}).score >= 80));
test('weak evidence stays unconfirmed', () => {
  assert.ok(compare(a, {
    ...a,
    frames: undefined
  }).score < 60);
  assert.ok(compare(a, {
    ...a,
    frames: frames.slice(0, 1)
  }).score < 95);
  assert.ok(compare(a, {
    ...a,
    duration: 25
  }).score < 60);
  assert.ok(compare(a, {
    ...a,
    frames: frames.map(() => '0'.repeat(64))
  }).score < 60);
});
test('sensitivity, rejection and duplicate groups', () => {
  const p = {
    ...a,
    id: 'post'
  };
  assert.equal(compare(a, p, {
    ...defaults,
    high: 100
  }).label, 'Possible match');
  const r = findMatches([a, {
    ...a,
    id: 'b'
  }], [p], [{
    local: 'a',
    post: 'post',
    status: 'rejected'
  }]);
  assert.equal(r.best.a, undefined);
  assert.equal(r.best.b.id, 'post');
  assert.deepEqual(r.groups, [['a', 'b']]);
});
test('dHash samples 64 horizontal differences', () => {
  const pixels = new Uint8ClampedArray(288);
  for (let i = 0; i < 72; i++) pixels[i * 4] = 9 - i % 9;
  assert.equal(dhash(pixels), '1'.repeat(64));
});
test('missing metrics stay missing and young videos wait', () => {
  assert.equal(engagement({
    ...a,
    views: 0
  }), undefined);
  assert.match(performanceRule({
    ...a,
    published: new Date().toISOString(),
    views: 5
  }), /Wait/);
  assert.match(performanceRule({
    ...a,
    views: 100001
  }), /Protected/);
});
test('worker hashes actual bytes and handles comparison requests', async () => {
  let result: any;
  Object.assign(globalThis, {
    self: globalThis,
    postMessage: (r: any) => {
      result = r.result;
    }
  });
  await import('../src/worker.ts');
  await (globalThis as any).onmessage({
    data: {
      file: new Blob(['abc']),
      pixels: []
    }
  });
  assert.equal(result.hash, 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  await (globalThis as any).onmessage({
    data: {
      locals: [a],
      posts: [{
        ...a,
        id: 'p'
      }],
      links: [],
      settings: defaults
    }
  });
  assert.equal(result.best.a.id, 'p');
});
