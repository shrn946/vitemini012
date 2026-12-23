import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { publicPost } from '../server/public.ts';
import { short } from '../server/seo.ts';
import { changed, check, format, parse } from '../server/textfile.ts';
import { answer, prompt, write } from '../server/writer.ts';
import { texts } from '../server/texts.ts';
test('the text file survives being read and saved, whatever a title holds', () => {
  assert.deepEqual(parse(readFileSync('server/texts.ts', 'utf8')), texts);
  const odd = { '1_2': ['a "b" \\ } = { `${x}`', 'ہنسی 😂 */', '#a'] as [string, string, string] };
  assert.deepEqual(parse(format(odd)), odd);
  assert.deepEqual(parse(format(odd).replace(/\n/g, '\r\n')), odd);
  assert.deepEqual(parse(format({})), {});
});
test('every saved text is usable and every short address is different', () => {
  const all = Object.entries(texts);
  for (const [id, [title, description, tags]] of all) assert.deepEqual(check({ title, description, tags }), [title, description, tags], id);
  assert.equal(new Set(all.map(([id]) => short(id))).size, all.length);
});
test('typed text is tidied up or refused', () => {
  assert.deepEqual(check({ title: ' A \n b ', description: 'c', tags: 'Funny, #Kids  Funny' }), ['A b', 'c', '#Funny #Kids']);
  for (const bad of [null, { title: 'a' }, { description: 'a' }, { title: 'a', description: 'b', tags: '#a-b' }, { title: 'a'.repeat(121), description: 'b' }]) assert.throws(() => check(bad));
});
test('the website shows its own text, or that of Facebook, at an address that does not move', () => {
  const [id, [title, description, tags]] = Object.entries(texts)[0];
  const data = { title: 'Facebook title', description: 'Facebook text', url: 'u' };
  const own = publicPost(id, data);
  assert.deepEqual([own.title, own.description, own.page], [title, description + '\n\n' + tags, '/video/facebook-title-' + short(id)]);
  assert.equal(publicPost('1_122000000000421310', data).title, 'Facebook title');
});
test('git tells which videos are not pushed yet', () => {
  assert.deepEqual(changed('--- a/x\n+++ b/x\n@@ -1 +1 @@\n-"1_2": ["a"],\n+"1_2": ["b"],\n+"1_3": ["c"],\n'), ['1_2', '1_3']);
});
test('an answer from Claude or Codex is used only when it is a complete text', async () => {
  assert.deepEqual(answer('Here:\n```json\n{"title":"A","description":"B","tags":"#C"}\n```'), ['A', 'B', '#C']);
  for (const bad of ['', 'no', '{"title":"A"}', '{"title":"A","description":"B","tags":"#a-b"}']) assert.throws(() => answer(bad));
  assert.ok(prompt('say "hi"\n" & del', []).includes('"say \\"hi\\"\\n\\" & del"'));
  await assert.rejects(write('constructor', 'x', []), /Choose/);
});
