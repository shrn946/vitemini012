import test from 'node:test';
import assert from 'node:assert/strict';
import { publicPost } from '../server/public.ts';
import { short } from '../server/seo.ts';
import { check, join, split } from '../server/text.ts';
import { texts } from '../server/texts.ts';
import { seoScore } from '../src/match';
test('every starting text is usable and every short address is different', () => {
  const all = Object.entries(texts);
  for (const [id, [title, description, tags]] of all) assert.deepEqual(check({ title, description, tags }), [title, description, tags], id);
  assert.equal(new Set(all.map(([id]) => short(id))).size, all.length);
});
test('typed text is tidied up or refused', () => {
  assert.deepEqual(check({ title: ' A \n b ', description: 'c', tags: 'Funny, #Kids  Funny' }), ['A b', 'c', '#Funny #Kids']);
  assert.deepEqual(check({ title: 'A' }), ['A', '', '']);
  for (const bad of [null, { description: 'a' }, { title: 'a', tags: '#a-b' }, { title: 'a'.repeat(201) }]) assert.throws(() => check(bad));
});
test('a Facebook text can be taken apart and put together again', () => {
  assert.deepEqual(split('Title 😂\n\nLine one\nLine two #Kids\n\n#Funny #Kids'), ['Title 😂', 'Line one Line two', '#Kids #Funny']);
  assert.deepEqual(split(''), ['', '', '']);
  assert.equal(join(['T', '', '#a']), 'T\n\n#a');
});
test('the website shows an edited text first, then the starting text, then that of Facebook', () => {
  const [id, [title, description, tags]] = Object.entries(texts)[0];
  const data = { title: 'Facebook title', description: 'Facebook text\n#a', url: 'u' };
  const own = publicPost(id, data);
  assert.deepEqual([own.title, own.description, own.page], [title, description + '\n\n' + tags, '/video/facebook-title-' + short(id)]);
  const edited = publicPost(id, { ...data, web: ['New', '', '#b'] });
  assert.deepEqual([edited.title, edited.description, edited.page], ['New', '#b', own.page]);
  const fresh = publicPost('1_122000000000421310', data);
  assert.deepEqual([fresh.title, fresh.description], ['Facebook title', 'Facebook text\n#a']);
});
test('more than five tags lowers the SEO score', () => {
  assert.equal(seoScore({ id: '1', description: 'A clear title for the video\n\nBas dekho\n\n#a #b #c #d #e #f' }), 90);
});
