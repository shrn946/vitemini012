import { createHash } from 'node:crypto';
import { admin, reveal } from './core.js';
import { coverPath, readSeo, toPost, videoPath, type Post } from './seo.js';
import { join, type Text } from './text.js';
import { texts } from './texts.js';
import { topicAt, topicsOf } from './topics.js';
// The one connected account whose Page is shown to the public, or nothing when that is not clear.
export async function publicPage(db = admin()) {
  const { data, error } = await db.from('facebook_connections').select('owner,data').eq('id', 'main').limit(2);
  if (error || data.length !== 1) return null;
  const connection = reveal(data[0].data.secret);
  const page = connection.pages.find((p: { id: string }) => p.id === connection.selected);
  return page ? { db, owner: data[0].owner as string, connection, page } : null;
}
export type Public = NonNullable<Awaited<ReturnType<typeof publicPage>>>;
export async function seoOf({ db, owner }: Public) {
  const { data, error } = await db.from('app_settings').select('data').eq('owner', owner).eq('id', 'main').maybeSingle();
  if (error) throw Error('Database read failed');
  return readSeo(data?.data);
}
// A video as the website shows it: with the text saved in the admin app, or else the one in texts.ts, or else Facebook's.
export function publicPost(id: string, data: any): Post {
  const post = toPost(id, data), own: Text | undefined = data.web || texts[id];
  const shown = { ...post, page: videoPath(post), ...(own && { title: own[0], description: join([own[1], own[2]]) }) };
  // #FunnyKids is on every video, also where the joke is not about kids. On the website it stays only in the Funny Kids category. Facebook and the database keep it.
  return topicsOf(shown).includes(topicAt('topic/cute-kids')!) ? shown : { ...shown, description: shown.description.replace(/#FunnyKids\b/gi, '#FunnyVideos') };
}
type Count = { id: string; views: number; published?: string };
// Real views decide: popular is the most watched of all time, trending the most watched per day among new videos.
// Small numbers say nothing, so a video needs 100 views, and a short list is shorter rather than filled up.
export function ranks(list: Count[], now = Date.now()) {
  const age = (v: Count) => (now - Date.parse(v.published || '')) / 864e5;
  const top = (from: Count[], score: (v: Count) => number) => from.filter(v => v.views >= 100).sort((a, b) => score(b) - score(a)).slice(0, 24).map(v => v.id);
  return { trending: top(list.filter(v => age(v) < 60), v => v.views / (Math.max(0, age(v)) + 2)), popular: top(list, v => v.views) };
}
// Only what the home page shows: the newest, the top of both lists, the desi shelf and older videos for the carousel.
// The older ones change every day. `total` tells the page that there is more to ask for.
export function homeOnly(all: { videos: Post[]; trending: string[]; popular: string[] }, day = new Date().toISOString().slice(0, 10)) {
  const trending = all.trending.slice(0, 4), popular = all.popular.slice(0, 8);
  const rest = all.videos.slice(8), top = new Set([...trending, ...popular]);
  const desi = rest.filter(v => !top.has(v.id) && topicsOf(v).some(x => x.slug === 'desi' || x.slug === 'comebacks')).slice(0, 20);
  const lot = (v: Post) => createHash('md5').update(day + v.id).digest('hex');
  const classics = rest.slice(-Math.max(16, Math.ceil(rest.length / 2))).map(v => [lot(v), v.id]).sort().slice(0, 32).map(x => x[1]);
  const wanted = new Set([...all.videos.slice(0, 8), ...desi].map(v => v.id).concat(...top, classics));
  return { videos: all.videos.filter(v => wanted.has(v.id)), trending, popular, classics, total: all.videos.length };
}
// The website is in English letters, so lines in Urdu script are left out of a picture's text. Facebook keeps them.
export const latin = (text: string) => text.split('\n').filter(line => !/[\u0600-\u06ff]/.test(line)).join('\n');
export type Picture = { id: string; text: string; url: string; published?: string; count: number };
// Videos for the website and for Google, and image posts for the website's Pictures page.
export async function allPosts({ db, owner, page }: Public) {
  const list: Post[] = [], pictures: Picture[] = [], counts: Count[] = [];
  for (let from = 0; ; from += 1000) {
    const rows = await db.from('facebook_posts').select('id,data').eq('owner', owner).eq('data->>page', page.id).eq('data->>source', 'Graph').order('id').range(from, from + 999);
    if (rows.error) throw Error('Database read failed');
    for (const { id, data } of rows.data) {
      if (data.deleted || !data.url) continue;
      if (data.images) pictures.push({ id, text: latin(data.description || ''), url: data.url, published: data.published, count: data.images.length });
      else {
        const post = publicPost(id, data);
        // Facebook's picture addresses stop working after a while. Ours stays and fetches a new one when needed.
        list.push({ ...post, thumb: post.thumb && coverPath(id) });
        counts.push({ id, views: Number(data.views) || 0, published: data.published });
      }
    }
    if (rows.data.length < 1000) break;
  }
  const newest = (a: { published?: string }, b: { published?: string }) => String(b.published).localeCompare(String(a.published));
  return { videos: list.sort(newest), pictures: pictures.sort(newest), ...ranks(counts) };
}
