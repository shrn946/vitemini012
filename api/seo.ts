import { graph, type Req, type Res } from '../server/core.js';
import { lists, tagOf } from '../server/cached.js';
import { isGoogle, relay } from '../server/clip.js';
import { largerCover } from '../server/cover.js';
import { allPosts, publicPage, publicPost, seoOf } from '../server/public.js';
import { perPage, robots, sitemap, storyPage, topicPage, videoPage, videosPage } from '../server/seo.js';
import { storyAt } from '../server/stories.js';
import { t } from '../src/words.js';
import { inTopic, topicAt, trending } from '../server/topics.js';
// /video/…, /topic/…, /story/…, /cover/….jpg, /clip/….mp4, /picture/….jpg, /sitemap.xml and /robots.txt. Until SEO is on in Settings the last two answer 404,
// and the video pages open from the app's own list but ask Google not to list them.
export default async function seoPages(req: Req, res: Res) {
  const end = (status: number, type: string, body: string | Buffer, cache = 'no-store') => {
    res.writeHead(status, { 'Content-Type': type, 'Cache-Control': cache });
    res.end(body);
  };
  const missing = () => end(404, 'text/html; charset=utf-8', '<!doctype html><meta name="robots" content="noindex"><title>Not found</title><p>This page is not here. <a href="/">Go to the home page</a></p><script defer src="/snow.js"></script>');
  const go = (status: number, to: string, cache: string) => {
    res.writeHead(status, { Location: to, 'Cache-Control': cache });
    res.end();
  };
  try {
    const asked = new URL(req.url || '/', 'http://localhost').searchParams,
      query = (req as Req & { query?: Record<string, string> }).query;
    const kind = String(query?.kind ?? asked.get('kind') ?? ''),
      slug = String(query?.slug ?? asked.get('slug') ?? '');
    const n = Number(query?.n ?? asked.get('n') ?? 1);
    if (!Number.isInteger(n) || n < 1 || n > 10000) return missing();
    // The first page of a list has one address only.
    if ((query?.n ?? asked.get('n')) === '1') return go(301, kind === 'topic' ? '/topic/' + encodeURIComponent(slug) : '/videos', 'public, s-maxage=600');
    const site = await publicPage();
    const seo = site && await seoOf(site);
    if (!site || !seo && (kind === 'robots' || kind === 'sitemap')) return missing();
    if (!seo) res.setHeader('X-Robots-Tag', 'noindex');
    // Kept only briefly while SEO is off, so Google never meets an old "do not list" page after it is switched on.
    const page = seo ? 'public, s-maxage=60, stale-while-revalidate=60' : 'public, s-maxage=30';
    if (seo && kind === 'robots') return end(200, 'text/plain; charset=utf-8', robots(seo), page);
    if (seo && kind === 'sitemap') {
      res.setHeader('Vercel-Cache-Tag', lists);
      const all = await allPosts(site);
      return end(200, 'application/xml; charset=utf-8', sitemap(all.videos, seo, site.page.name, !!all.trending.length), page);
    }
    if (kind === 'story') {
      const story = storyAt('story/' + slug);
      return story ? end(200, 'text/html; charset=utf-8', storyPage(story, site.page.name, seo), page) : missing();
    }
    if (kind === 'topic') {
      res.setHeader('Vercel-Cache-Tag', lists);
      const topic = topicAt('topic/' + slug), all = topic && await allPosts(site);
      const list = !all ? [] : topic === trending ? all.trending.flatMap(id => all.videos.find(v => v.id === id) || []) : inTopic(topic!, all.videos);
      // It reads the whole list, so a finished page is kept longer than a video's.
      return topic && list.length > (n - 1) * perPage ? end(200, 'text/html; charset=utf-8', topicPage(topic, list, site.page.name, seo, n), seo ? 'public, s-maxage=600, stale-while-revalidate=86400' : page) : missing();
    }
    // Facebook's picture addresses expire, so ours stay the same and ask for a new one when needed.
    const load = async (address?: string) => {
      if (!address) return null;
      const u = new URL(address);
      if (u.protocol !== 'https:' || !u.hostname.endsWith('.fbcdn.net')) return null;
      const r = await fetch(u, { signal: AbortSignal.timeout(10000), redirect: 'error' });
      const type = r.headers.get('content-type') || '';
      return r.ok && /^image\/(jpeg|png|webp)$/.test(type) ? { type, body: Buffer.from(await r.arrayBuffer()) } : null;
    };
    const image = (picture: Awaited<ReturnType<typeof load>>, cache = 'public, max-age=86400, s-maxage=2592000') => picture ? end(200, picture.type, picture.body, cache) : missing();
    const posts = () => site.db.from('facebook_posts').select('id,data').eq('owner', site.owner).eq('data->>page', site.page.id).eq('data->>source', 'Graph').is('data->images', null);
    if (kind === 'videos') {
      // One more than fits tells whether there is a next page.
      const rows = await posts().order('data->>published', { ascending: false }).range((n - 1) * perPage, n * perPage);
      if (rows.error) throw Error('Database read failed');
      const list = rows.data.slice(0, perPage).filter(r => !r.data.deleted && r.data.url).map(r => publicPost(r.id, r.data));
      if (!list.length && n > 1) return missing();
      res.setHeader('Vercel-Cache-Tag', lists);
      return end(200, 'text/html; charset=utf-8', videosPage(list, site.page.name, n, rows.data.length > perPage, t('allVideos'), t('videosText')), seo ? 'public, s-maxage=600, stale-while-revalidate=86400' : page);
    }
    if (kind === 'picture') {
      const [, post, n, small] = slug.match(/^(\d{5,30})-(\d{1,3})(-s)?$/) || [];
      if (!post) return missing();
      res.setHeader('Vercel-Cache-Tag', tagOf(post));
      const row = await site.db.from('facebook_posts').select('data').eq('owner', site.owner).eq('id', site.page.id + '_' + post).maybeSingle();
      if (row.error) throw Error('Database read failed');
      const saved = row.data?.data, one = saved?.deleted ? undefined : saved?.images?.[+n];
      if (!one) return missing();
      const sizes: { width: number; source: string }[] = await graph(one.id, site.page.access_token, { fields: 'images' }).then(r => r.images || [], () => []);
      const fits = sizes.filter(i => small ? i.width >= 480 : i.width <= 2048).sort((a, b) => small ? a.width - b.width : b.width - a.width);
      return image(await load((fits[0] || sizes[0])?.source).catch(() => null) || await load(one.src).catch(() => null));
    }
    const digits = slug.match(/(\d{5,30})$/)?.[1];
    if (!digits) return missing();
    const { data: row, error } = await (digits.length === 9
      // Each _ stands for any one character: the digits that a short address leaves out.
      ? posts().like('id', site.page.id + '____' + digits + '______') : posts().eq('id', site.page.id + '_' + digits)).limit(1).maybeSingle();
    if (error) throw Error('Database read failed');
    if (!row || row.data.deleted || !row.data.url) return missing();
    res.setHeader('Vercel-Cache-Tag', tagOf(row.id));
    if (kind === 'video') {
      const post = publicPost(row.id, row.data);
      if ('/video/' + slug !== post.page) {
        // The notes of the link maker go along, so Google Analytics still learns where the visitor came from.
        const notes = new URLSearchParams([...asked].filter(([name]) => name.startsWith('utm_'))).toString();
        return go(301, post.page! + (notes && '?' + notes), page);
      }
      const older = await posts().lt('data->>published', post.published || '').order('data->>published', { ascending: false }).limit(4),
        newer = await posts().gt('data->>published', post.published || '').order('data->>published').limit(4);
      if (older.error || newer.error) throw Error('Database read failed');
      const more = [...newer.data.reverse(), ...older.data].filter(r => !r.data.deleted && r.data.url && r.data.thumb).map(r => publicPost(r.id, r.data));
      return end(200, 'text/html; charset=utf-8', videoPage(post, more, site.page.name, seo), page);
    }
    const video = /^\d+$/.test(row.data.video || '') ? row.data.video as string : '';
    if (kind === 'clip') {
      const source = video && (await graph(video, site.page.access_token, { fields: 'source' })).source;
      if (!source) return missing();
      if (isGoogle(req.headers['user-agent'])) return await relay(source, req, res);
      // Kept apart for each kind of browser, so Google is never handed a visitor's saved answer.
      res.setHeader('Vary', 'User-Agent');
      return go(302, source, 'public, s-maxage=1800');
    }
    if (kind === 'cover') {
      const large = video ? await load(await largerCover(video, site.page.access_token)).catch(() => null) : null;
      if (large) return image(large);
      // The small one is kept only for an hour, so a larger one is asked for again.
      const cache = video ? 'public, max-age=3600, s-maxage=3600' : undefined;
      return image(await load(row.data.thumb).catch(() => null) || (video ? await load((await graph(video, site.page.access_token, { fields: 'picture' })).picture) : null), cache);
    }
    return missing();
  } catch (e) {
    console.error(e);
    // Tells Google to come back later instead of dropping the page.
    res.setHeader('Retry-After', '600');
    end(503, 'text/plain; charset=utf-8', 'Please try again later.');
  }
}
