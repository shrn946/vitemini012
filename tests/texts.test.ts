import test from 'node:test';
import assert from 'node:assert/strict';
import { latin, publicPost } from '../server/public.ts';
import { short } from '../server/seo.ts';
import { check, join, split } from '../server/text.ts';
import { texts } from '../server/texts.ts';
import { related } from '../src/related.ts';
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
  assert.deepEqual([own.title, own.description, own.page], [title, (description + '\n\n' + tags).replace(/#FunnyKids\b/g, '#FunnyVideos'), '/video/facebook-title-' + short(id)]);
  const edited = publicPost(id, { ...data, web: ['New', '', '#b'] });
  assert.deepEqual([edited.title, edited.description, edited.page], ['New', '#b', own.page]);
  const fresh = publicPost('1_122000000000421310', data);
  assert.deepEqual([fresh.title, fresh.description], ['Facebook title', 'Facebook text\n#a']);
});
test('related videos share words, never include the video itself and all others follow', () => {
  const all = Array.from({ length: 60 }, (_, i) => ({ id: String(i), title: i % 6 ? 'Cat ' + i : 'Doctor Sahab ' + i, description: '#MiniGiggles' }));
  const got = related(all[0], all, 9);
  assert.equal(new Set(got.map(v => v.id)).size, 59);
  assert.ok(!got.includes(all[0]) && got.slice(0, 9).every(v => v.title.startsWith('Doctor')));
});
test('more than five tags lowers the SEO score', () => {
  assert.equal(seoScore({ id: '1', description: 'A clear title for the video\n\nBas dekho\n\n#a #b #c #d #e #f' }), 90);
});
test('the website uses English letters, not Urdu script', () => {
  for (const [id, text] of Object.entries(texts)) assert.doesNotMatch(text.join(' '), /[\u0600-\u06ff]/, id);
  assert.equal(latin('Must Watch!\n\u06a9\u0628\u06be\u06cc funny\nThe end #a'), 'Must Watch!\nThe end #a');
});
