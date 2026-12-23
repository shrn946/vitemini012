import test from 'node:test';
import assert from 'node:assert/strict';
import { find, tidy } from '../server/find.ts';

test('views, reactions, title and Page are read from a Facebook result', () => {
  const v = tidy({ title: '5.8M views · 187K reactions | kids are hilarious 😂🤣 | Taylor Black', url: 'https://facebook.com/reel/1032181052866118', snippet: '**', thumbnail_url: 'https://scontent-x.xx.fbcdn.net/a.jpg' })!;
  assert.deepEqual(v, { url: 'https://www.facebook.com/reel/1032181052866118', title: 'kids are hilarious 😂🤣', page: 'Taylor Black', views: 5800000, reactions: 187000, thumb: 'https://scontent-x.xx.fbcdn.net/a.jpg', note: '' });
  assert.equal(tidy({ title: '1.9K views · 20 reactions | A | B | BBC', url: 'https://facebook.com/x/videos/a/1' })!.title, 'A | B');
});
test('numbers inside a title are not taken as views', () => {
  assert.equal(tidy({ title: '1 million views #comedy', url: 'https://www.facebook.com/a/videos/b/1743652490065984/' })!.views, undefined);
  assert.equal(tidy({ title: 'TWO BOYS AND 16.9 MILLION VIEWS', url: 'https://www.facebook.com/a/videos/b/1' })!.views, undefined);
});
test('pages that are not Facebook videos are left out', () => {
  for (const url of ['https://facebook.com/dialog/feed?x=1', 'https://code.prod.facebook.com/videos/1', 'https://evil.com/facebook.com/reel/1', 'javascript:alert(1)', 'https://facebook.com/a/posts/b/1']) assert.equal(tidy({ title: 'x', url }), null);
  assert.equal(tidy({ title: 'x', url: 'https://facebook.com/reel/1', thumbnail_url: 'https://evil.com/a.jpg' })!.thumb, undefined);
  assert.equal(tidy({ title: '5.6M views · 65K reactions | A | B', url: 'https://facebook.com/6/posts/a/122176492874700206' })!.views, 5600000);
});
test('a search reads three pages, joins copies and explains refusals', async () => {
  process.env.TINYFISH_API_KEY = 'k';
  const input = { query: 'funny kids', country: 'PK', from: 0 };
  const urls: URL[] = [];
  let code = (_: number) => 200;
  globalThis.fetch = (async (u: string, init: any) => {
    const url = new URL(u), page = Number(url.searchParams.get('page'));
    urls.push(url);
    assert.equal(init.headers['X-API-Key'], 'k');
    return Response.json({ results: [{ title: 'Same', url: 'https://facebook.com/a/videos/x/1032181052866118' }, { title: '2M views · 1K reactions | Same | P', url: 'https://web.facebook.com/reel/1032181052866118' }, { title: 'v', url: 'https://facebook.com/reel/9999999' + page + '1' }] }, { status: code(page) });
  }) as typeof fetch;
  const r = await find(input);
  assert.deepEqual(urls.map(u => u.searchParams.get('page')), ['0', '1', '2']);
  assert.ok(urls[0].searchParams.get('include_domains') === 'facebook.com' && !urls[0].href.includes('k='));
  assert.equal(r.videos.length, 4);
  assert.equal(r.videos[0].views, 2000000);
  assert.equal(r.next, 3);
  code = p => p ? 429 : 200;
  assert.equal((await find(input)).videos.length, 2);
  code = () => 401;
  await assert.rejects(find(input), /Configure a valid TINYFISH_API_KEY/);
  code = () => 429;
  await assert.rejects(find(input), /^Error: Daily/);
  delete process.env.TINYFISH_API_KEY;
  await assert.rejects(find(input), /Configure TINYFISH_API_KEY/);
});
