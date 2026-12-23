import test from 'node:test';
import assert from 'node:assert/strict';
import { host, playable, readSeo, robots, sitemap, videoPage, videoPath } from '../server/seo.ts';
const seo = { domain: 'minigiggles.com', title: 'T', about: 'A' };
const post = { id: '12_122135638455421310', title: 'Ice Cream Ka Bill Aaya! 🍦😂 | </script><b>', description: 'Hi & "bye"\n#fun', url: 'https://www.facebook.com/reel/1/', thumb: 'https://x.fbcdn.net/a.jpg', published: '2026-12-23T08:26:09+0000', duration: 10.026 };
test('SEO stays off until it is switched on with a real domain', () => {
  assert.equal(host(' https://WWW.Mini-Giggles.com/path?x '), 'www.mini-giggles.com');
  for (const bad of ['', 'minigiggles', 'a b.com', 'x.com"><script>', '-a.com', undefined]) assert.equal(host(bad), '', String(bad));
  assert.equal(readSeo(undefined), null);
  assert.equal(readSeo({ seo: false, domain: 'minigiggles.com' }), null);
  assert.equal(readSeo({ seo: true, domain: '' }), null);
  assert.equal(readSeo({ seo: true, domain: 'minigiggles.com' })!.domain, 'minigiggles.com');
});
test('a video keeps one readable address', () => {
  assert.equal(videoPath(post), '/video/ice-cream-ka-bill-aaya-122135638455421310');
  assert.equal(videoPath({ id: '12_99999', title: 'بچے' }), '/video/99999');
});
test('the video page is complete and cannot be broken by a title', () => {
  const html = videoPage(post, [{ ...post, id: '12_55555', title: 'Next' }], 'MiniGiggles', seo);
  assert.ok(!html.includes('<b>'));
  assert.equal(html.match(/<\/script>/g)!.length, 1);
  const data = JSON.parse(html.match(/ld\+json">(.*?)<\/script>/s)![1]);
  assert.deepEqual([data['@type'], data.uploadDate, data.duration, data.thumbnailUrl[0], data.contentUrl], ['VideoObject', '2026-12-23T08:26:09.000Z', 'PT10S', 'https://minigiggles.com/cover/122135638455421310.jpg', 'https://minigiggles.com/clip/122135638455421310.mp4']);
  assert.match(html, /rel="canonical" href="https:&#47;|rel="canonical" href="https:\/\/minigiggles\.com\/video\/ice-cream/);
  assert.match(html, /href="\/video\/next-55555"/);
  assert.match(html, /<video class="player"[^>]+src="\/clip\/122135638455421310\.mp4"/);
  assert.match(videoPage(post, [], 'MiniGiggles', seo, true), /<iframe[^>]+facebook\.com\/plugins\/video\.php\?href=https%3A%2F%2Fwww\.facebook\.com%2Freel%2F1%2F/);
});
test('the sitemap lists videos that have a cover', () => {
  const map = sitemap([post, { ...post, id: '12_66666', thumb: undefined }], seo, 'MiniGiggles');
  assert.equal(map.match(/<video:video>/g)!.length, 1);
  assert.match(map, /<loc>https:\/\/minigiggles\.com\/video\/ice-cream-ka-bill-aaya-122135638455421310<\/loc>/);
  assert.match(robots(seo), /Sitemap: https:\/\/minigiggles\.com\/sitemap\.xml/);
});
test("Facebook's player is used only when it has the video", async () => {
  const answers: Record<string, () => Response> = { yes: () => new Response('"browser_native_hd_url":"x"'), no: () => new Response("This video can't be embedded."), down: () => { throw Error('offline'); } };
  const real = globalThis.fetch, got: boolean[] = [];
  for (const k of ['yes', 'no', 'down']) {
    globalThis.fetch = (async () => answers[k]()) as typeof fetch;
    got.push(await playable(post));
  }
  globalThis.fetch = real;
  assert.deepEqual(got, [true, false, false]);
});
