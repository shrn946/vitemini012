import { fitting } from '../server/cover.ts';
import { Writable } from 'node:stream';
import { isGoogle, relay } from '../server/clip';
import { videosPage } from '../server/seo.js';
import { allPosts } from '../server/public.js';
import { heads, headTags } from '../server/heads.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { defaultPage, seal } from '../server/core.ts';
import { everyTopic, inTopic, topicAt, topics, topicsOf } from '../server/topics.ts';
import { stories, storyAt, storyOf } from '../server/stories.ts';
import { homeOnly, publicPost, ranks } from '../server/public.ts';
import seoPages from '../api/seo.ts';
import { host, readSeo, robots, sitemap, storyPage, topicPage, videoPage, videoPath } from '../server/seo.ts';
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
  assert.equal(videoPath(post), '/video/ice-cream-ka-bill-aaya-135638455');
  assert.equal(videoPath({ id: '12_99999', title: 'بچے' }), '/video/99999');
  assert.equal(videoPath({ id: '12_122135638455421310', title: 'Abcdefghijklmnopqrstuvwxyz abcdefghijk' }), '/video/abcdefghijklmnopqrstuvwxyz-135638455');
});
test('the video page is complete and cannot be broken by a title', () => {
  const html = videoPage(post, [{ ...post, id: '12_55555', title: 'Next' }], 'MiniGiggles', seo);
  assert.ok(!html.includes('<b>'));
  assert.equal(html.match(/<\/script>/g)!.length, 5);
  const own = JSON.parse(html.match(/id="watch">(.*?)<\/script>/s)![1]);
  assert.deepEqual([own.video.title, own.video.thumb, own.more[0].page], [post.title, '/cover/122135638455421310.jpg', '/video/next-55555']);
  for (const file of ['/assets/app.js', '/assets/app.css']) assert.ok(html.includes(file));
  const data = JSON.parse(html.match(/ld\+json">(.*?)<\/script>/s)![1]);
  const [film, trail] = data['@graph'];
  assert.deepEqual(trail.itemListElement.map((x: { name: string }) => x.name).slice(0, 2), ['Home', 'Videos']);
  assert.deepEqual([film['@type'], film.uploadDate, film.duration, film.thumbnailUrl[0], film.contentUrl], ['VideoObject', '2026-12-23T08:26:09.000Z', 'PT10S', 'https://minigiggles.com/cover/122135638455421310.jpg', 'https://minigiggles.com/clip/122135638455421310.mp4']);
  assert.match(html, /rel="canonical" href="https:&#47;|rel="canonical" href="https:\/\/minigiggles\.com\/video\/ice-cream/);
  assert.match(html, /href="\/video\/next-55555"/);
  assert.match(html, /<video class="player"[^>]+src="\/clip\/122135638455421310\.mp4"/);
  assert.match(html, /<\/video><span class="start".+<\/div><a class="button fan" href="https:\/\/www\.facebook\.com\/theminigiggles"/);
  assert.ok(html.includes(' loop ') && !html.includes('plugins/video.php'));
});
test('a video joins a topic by hashtag or by a clear word in its title', () => {
  const find = (title: string, description = '') => topicsOf({ title, description }).map(t => t.slug);
  assert.deepEqual(find('Roti gol nahi', 'Hi #FoodieKids #MiniGiggles'), ['food']);
  assert.deepEqual(find('Doctor Sahab Aur Chai'), ['food', 'doctor']);
  // Part of a word, or a word that is only in the text, is not enough.
  assert.deepEqual(find('Chaiwala', 'ek doctor aaya #FoodieKidsClub'), []);
  assert.equal(inTopic(topicAt('/topic/food/')!, [{ title: 'Chai', description: '' }, { title: 'x', description: '' }]).length, 1);
  assert.equal(topicAt('topic/nothing'), undefined);
});
test('trending and popular come from real views, and old or unseen videos do not trend', () => {
  const now = Date.parse('2026-12-24T00:00:00Z'), v = (id: string, views: number, published: string) => ({ id, views, published });
  const got = ranks([v('old', 90000, '2026-07-01'), v('new', 5000, '2026-12-22'), v('slow', 6000, '2026-11-10'), v('few', 99, '2026-12-23')], now);
  assert.deepEqual(got, { trending: ['new', 'slow'], popular: ['old', 'slow', 'new'] });
});
test('the home page gets a short list, and knows that there is more', () => {
  const videos = Array.from({ length: 300 }, (_, i) => ({ id: 'v' + i, title: 'Video ' + i, description: i % 3 ? '' : '#DesiComedy', url: 'u', page: '/video/v' + i }));
  const all = { videos, trending: ['v9', 'v20', 'v30', 'v40', 'v50'], popular: ['v200', 'v9'] };
  const got = homeOnly(all, '2026-12-24'), ids = got.videos.map(v => v.id);
  assert.ok(got.total === 300 && ids.length < 70 && new Set(ids).size === ids.length);
  assert.deepEqual(ids.slice(0, 8), videos.slice(0, 8).map(v => v.id));
  assert.ok([...got.trending, ...got.popular, ...got.classics].every(id => ids.includes(id)));
  assert.equal(got.trending.length, 4);
  assert.ok(got.classics.length === 32 && got.classics.every(id => +id.slice(1) >= 154));
  assert.deepEqual(homeOnly(all, '2026-12-24').classics, got.classics);
  assert.notDeepEqual(homeOnly(all, '2026-12-25').classics, got.classics);
  assert.equal(homeOnly({ videos: videos.slice(0, 5), trending: [], popular: [] }).videos.length, 5);
});
test('#FunnyKids stays on the website only for videos about kids', () => {
  const row = (message: string) => publicPost('1_122000000000421310', { title: 'x', description: message, url: 'u' }).description;
  assert.equal(row('Chai #ChaiLovers #FunnyKids'), 'Chai #ChaiLovers #FunnyVideos');
  assert.equal(row('Hi #CuteKids #FunnyKids'), 'Hi #CuteKids #FunnyKids');
});
test('the hashtag that the upload form adds puts a video in exactly that topic', () => {
  for (const t of topics) assert.deepEqual(topicsOf({ title: '', description: '#' + t.tag }), [t]);
});
test('every topic page has its own address, title and texts, and is in the sitemap', () => {
  const map = sitemap([], seo, 'MiniGiggles', true);
  assert.ok(!sitemap([], seo, 'MiniGiggles').includes('/topic/trending'));
  for (const key of ['slug', 'name', 'title', 'about', 'intro', 'more', 'heading'] as const) assert.equal(new Set(everyTopic.map(t => t[key])).size, everyTopic.length, key);
  // Addresses that Google and visitors already know.
  for (const slug of 'food animals school doctor wedding husband-wife family comebacks songs-dance shayari friends phone cute-kids money makeup punjabi'.split(' ')) assert.ok(topicAt('topic/' + slug), slug);
  for (const t of everyTopic) {
    assert.ok(t.title.length <= 60 && t.about.length <= 155 && /^[a-z-]+$/.test(t.slug), t.slug);
    assert.ok(map.includes('<loc>https://minigiggles.com/topic/' + t.slug + '</loc>'));
    assert.ok(headTags('topic/' + t.slug).includes('canonical" href="https://theminigiggles.com/topic/' + t.slug));
  }
  const food = topicAt('topic/food')!;
  const html = topicPage(food, Array(30).fill(post), 'MiniGiggles', seo);
  assert.ok(!html.includes('<b>'));
  assert.equal(html.match(/<li>/g)!.length, 24);
  assert.equal(JSON.parse(html.match(/id="topic">(.*?)<\/script>/s)![1]).videos.length, 24);
  assert.equal(JSON.parse(html.match(/ld\+json">(.*?)<\/script>/s)![1])['@graph'][1].itemListElement[2].item, 'https://minigiggles.com/topic/food');
  assert.match(topicPage(food, [post], 'MiniGiggles', null), /content="noindex"/);
});
test('every story has its own address, texts and video, and its page holds the whole text', () => {
  const map = sitemap([], seo, 'MiniGiggles');
  for (const key of ['slug', 'name', 'title', 'about'] as const) assert.equal(new Set(stories.map(s => s[key])).size, stories.length, key);
  for (const s of stories) {
    assert.ok(s.title.length <= 65 && s.about.length <= 155 && /^[a-z-]+$/.test(s.slug), s.slug);
    assert.ok(s.text.join(' ').split(' ').length > 400, s.slug);
    assert.match(s.video.page, /^\/video\/[a-z0-9-]+-\d{9}$/);
    assert.ok(s.video.id.includes(s.video.page.slice(-9)), s.slug);
    assert.equal(storyOf(s.video), s);
    assert.equal(storyAt('/story/' + s.slug), s);
    assert.ok(map.includes('<loc>https://minigiggles.com/story/' + s.slug + '</loc>'));
    const html = storyPage(s, 'MiniGiggles', seo);
    assert.equal(html.match(/<div class="story">(.*?)<h2>/s)![1].match(/<p>/g)!.length, s.text.length);
    assert.equal(JSON.parse(html.match(/ld\+json">(.*?)<\/script>/s)![1])['@graph'][0].headline, s.name);
  }
});
test('the sitemap lists videos that have a cover', () => {
  const map = sitemap([post, { ...post, id: '12_66666', thumb: undefined }], seo, 'MiniGiggles');
  assert.equal(map.match(/<video:video>/g)!.length, 1);
  assert.match(map, /<loc>https:\/\/minigiggles\.com\/video\/ice-cream-ka-bill-aaya-135638455<\/loc>/);
  assert.match(robots(seo), /Sitemap: https:\/\/minigiggles\.com\/sitemap\.xml/);
});
test('with SEO off a video page opens but is hidden from Google, and nothing is offered to it', async () => {
  Object.assign(process.env, { VITE_SUPABASE_URL: 'https://db.example.co', SUPABASE_SERVICE_ROLE_KEY: 'k', TOKEN_ENCRYPTION_KEY: randomBytes(32).toString('base64') });
  const id = defaultPage + '_122135638455421310', row = { id, data: { ...post, page: defaultPage, source: 'Graph' } };
  let settings: object = {};
  // The database library looks for this on start; Node 20 does not have it, the live server does.
  (globalThis as { WebSocket?: unknown }).WebSocket ??= class {};
  const real = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request) => {
    const u = new URL(input instanceof Request ? input.url : input), table = u.pathname.split('/').at(-1);
    return Response.json(table === 'facebook_connections' ? [{ owner: 'o', data: { secret: seal({ pages: [{ id: defaultPage, name: 'MiniGiggles', access_token: 't' }] }) } }]
      : table === 'app_settings' ? [{ data: settings }] : u.searchParams.has('id') ? ['eq.' + id, 'like.' + defaultPage + '____135638455______'].includes(u.searchParams.get('id')!) ? [row] : [] : []);
  }) as typeof fetch;
  const ask = async (query: string) => {
    const got = { status: 0, body: '', headers: {} as Record<string, string> };
    const res = { setHeader: (k: string, v: string) => (got.headers[k] = v), writeHead: (s: number, h: object) => (got.status = s, Object.assign(got.headers, h)), end: (b?: string) => (got.body = String(b || '')) };
    await seoPages({ url: '/api/seo?' + query } as never, res as never);
    return got;
  };
  const picture = row.data as Record<string, unknown>;
  picture.images = [{ id: '7', src: 'https://x.fbcdn.net/old.jpg' }];
  const plain = globalThis.fetch, asked: string[] = [];
  globalThis.fetch = (async (input: string | URL | Request) => {
    const u = new URL(input instanceof Request ? input.url : input);
    if (u.hostname === 'graph.facebook.com') return Response.json({ images: [{ width: 3000, source: 'https://x.fbcdn.net/huge' }, { width: 1080, source: 'https://x.fbcdn.net/big' }, { width: 600, source: 'https://x.fbcdn.net/mid' }, { width: 130, source: 'https://x.fbcdn.net/tiny' }] });
    if (u.hostname !== 'x.fbcdn.net') return plain(input);
    asked.push(u.pathname);
    return new Response('x', { headers: { 'content-type': 'image/jpeg' } });
  }) as typeof fetch;
  process.env.META_GRAPH_API_VERSION = 'v0';
  for (const [n, code] of [['0', 200], ['0-s', 200], ['1', 404], ['x', 404]]) assert.equal((await ask('kind=picture&slug=122135638455421310-' + n)).status, code, String(n));
  assert.deepEqual(asked, ['/big', '/mid']);
  globalThis.fetch = plain;
  delete picture.images;
  const slug = videoPath({ ...post, id }).slice(7);
  const off = await ask('kind=video&slug=' + slug);
  assert.equal(off.status, 200);
  assert.equal(off.headers['X-Robots-Tag'], 'noindex');
  assert.match(off.body, /content="noindex"/);
  assert.doesNotMatch(off.body, /canonical|ld\+json|og:url/);
  const old = await ask('kind=video&slug=ice-cream-ka-bill-aaya-122135638455421310');
  assert.deepEqual([old.status, old.headers.Location], [301, '/video/' + slug]);
  const noted = await ask('kind=video&slug=ice-cream-ka-bill-aaya-122135638455421310&utm_source=facebook&utm_campaign=comment&other=1');
  assert.equal(noted.headers.Location, '/video/' + slug + '?utm_source=facebook&utm_campaign=comment');
  for (const q of ['kind=sitemap', 'kind=robots', 'kind=video&slug=x-99999']) assert.equal((await ask(q)).status, 404, q);
  settings = { seo: true, domain: 'minigiggles.com' };
  const on = await ask('kind=video&slug=' + slug);
  assert.equal(on.headers['X-Robots-Tag'], undefined);
  assert.match(on.body, /rel="canonical" href="https:\/\/minigiggles\.com/);
  assert.equal((await ask('kind=sitemap')).status, 200);
  assert.equal((await ask('kind=topic&slug=nothing')).status, 404);
  assert.equal((await ask('kind=story&slug=nothing')).status, 404);
  assert.match((await ask('kind=story&slug=' + stories[0].slug)).body, /content="index,follow/);
  globalThis.fetch = real;
});
test('every main page has its own title and description, and private ones are not listed', () => {
  const listed = Object.keys(heads).filter(page => !heads[page].hidden);
  assert.deepEqual(listed, ['', 'videos', 'topics', 'stories', 'gallery', 'about', 'privacy', 'contact', 'terms']);
  assert.equal(new Set(listed.map(page => heads[page].title)).size, 9);
  for (const page of listed) {
    assert.ok(heads[page].title.length <= 60 && heads[page].about.length <= 155, page);
    assert.match(headTags(page), new RegExp('rel="canonical" href="https://theminigiggles.com/' + page + '"'));
    assert.match(headTags(page), /og:image" content="https:\/\/theminigiggles\.com\/share\.jpg/);
  }
  assert.match(headTags('login'), /noindex/);
});

test('the public list never hands out a Facebook picture address, which would expire', async () => {
  const row = (id: string, thumb?: string) => ({ id, data: { url: 'https://www.facebook.com/reel/1', title: 'A', thumb } });
  const rows = [row('12_111111', 'https://scontent.xx.fbcdn.net/a.jpg?oe=1'), row('12_222222')];
  const query: any = { select: () => query, eq: () => query, order: () => query, range: async () => ({ data: rows }) };
  const { videos } = await allPosts({ db: { from: () => query }, owner: 'o', page: { id: '12' } } as any);
  assert.deepEqual(videos.map(v => v.thumb), ['/cover/111111.jpg', undefined]);
});

test('long lists are cut into pages that link to each other', () => {
  const list = Array.from({ length: 30 }, (_, i) => ({ ...post, id: '12_' + (100000 + i), title: 'Video ' + i }));
  const first = videosPage(list.slice(0, 24), 'MiniGiggles', 1, true, 'All videos', 'Text');
  assert.match(first, /href="\/videos\/2">Older videos/);
  assert.match(first, /rel="canonical" href="https:\/\/theminigiggles\.com\/videos"/);
  const second = videosPage(list.slice(24), 'MiniGiggles', 2, false, 'All videos', 'Text');
  assert.match(second, /<title>[^<]*Page 2[^<]*<\/title>/);
  assert.match(second, /rel="canonical" href="https:\/\/theminigiggles\.com\/videos\/2"/);
  assert.match(second, /href="\/videos">Newer videos/);
  assert.ok(!second.includes('Older videos'));
  const topic = topicPage(topics[0], list, 'MiniGiggles', seo, 2);
  assert.ok(topic.includes('/topic/' + topics[0].slug + '/2"') && topic.includes('>Video 29<') && !topic.includes('>Video 0<'));
});

test('Google gets a video through our own address, visitors do not', async () => {
  assert.ok(isGoogle('Googlebot-Video/1.0') && isGoogle('Mozilla/5.0 (compatible; Googlebot/2.1)') && isGoogle('Google-InspectionTool/1.0'));
  assert.ok(!isGoogle('Mozilla/5.0 (Windows NT 10.0) Chrome/150.0') && !isGoogle(undefined));
  const sent: { status?: number; headers?: Record<string, string>; body: Buffer[] } = { body: [] };
  const res = new Writable({ write(chunk, _, done) { sent.body.push(chunk); done(); } }) as any;
  res.writeHead = (status: number, headers: Record<string, string>) => Object.assign(sent, { status, headers });
  const real = globalThis.fetch;
  let asked: any;
  globalThis.fetch = (async (_: unknown, options: any) => {
    asked = options;
    return new Response('abcd', { status: 206, headers: { 'content-type': 'video/mp4', 'content-length': '4', 'content-range': 'bytes 0-3/10' } });
  }) as typeof fetch;
  try {
    await relay('https://video.xx.fbcdn.net/a.mp4', { method: 'GET', headers: { range: 'bytes=0-3' } } as any, res);
    assert.equal(asked.headers.Range, 'bytes=0-3');
    assert.equal(sent.status, 206);
    assert.equal(sent.headers!['Content-Range'], 'bytes 0-3/10');
    assert.equal(Buffer.concat(sent.body).toString(), 'abcd');
    await assert.rejects(relay('https://example.com/a.mp4', { headers: {} } as any, res));
  } finally {
    globalThis.fetch = real;
  }
});

test('a video cover is wide enough, and a chosen one wins', () => {
  const size = (width: number, chosen = false) => ({ width, address: 'w' + width + (chosen ? 'c' : ''), chosen });
  assert.equal(fitting([size(160), size(1080), size(720)]), 'w720');
  assert.equal(fitting([size(160), size(405)]), 'w405');
  assert.equal(fitting([size(1080), size(405, true)]), 'w405c');
  assert.equal(fitting([]), undefined);
});
