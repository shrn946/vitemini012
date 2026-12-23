import { admin, reveal } from './core.js';
import { readSeo, toPost, videoPath, type Post } from './seo.js';
import { join, type Text } from './text.js';
import { texts } from './texts.js';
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
  return { ...post, page: videoPath(post), ...(own && { title: own[0], description: join([own[1], own[2]]) }) };
}
export type Picture = { id: string; text: string; url: string; published?: string; count: number };
// Videos for the website and for Google, and image posts for the website's Pictures page.
export async function allPosts({ db, owner, page }: Public) {
  const list: Post[] = [], pictures: Picture[] = [];
  for (let from = 0; ; from += 1000) {
    const rows = await db.from('facebook_posts').select('id,data').eq('owner', owner).eq('data->>page', page.id).eq('data->>source', 'Graph').order('id').range(from, from + 999);
    if (rows.error) throw Error('Database read failed');
    for (const { id, data } of rows.data) {
      if (data.deleted || !data.url) continue;
      if (data.images) pictures.push({ id, text: data.description || '', url: data.url, published: data.published, count: data.images.length });
      else list.push(publicPost(id, data));
    }
    if (rows.data.length < 1000) break;
  }
  const newest = (a: { published?: string }, b: { published?: string }) => String(b.published).localeCompare(String(a.published));
  return { videos: list.sort(newest), pictures: pictures.sort(newest) };
}
