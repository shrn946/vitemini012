import { admin, reveal } from './core.js';
import { readSeo, toPost, videoPath, type Post } from './seo.js';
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
// A video as the website shows it: with its own text when there is one, otherwise with Facebook's.
export function publicPost(id: string, data: any): Post {
  const post = toPost(id, data), own = texts[id];
  return { ...post, page: videoPath(post), ...(own && { title: own[0], description: (own[1] + '\n\n' + own[2]).trim() }) };
}
export async function allPosts({ db, owner, page }: Public) {
  const list: Post[] = [];
  for (let from = 0; ; from += 1000) {
    const rows = await db.from('facebook_posts').select('id,data').eq('owner', owner).eq('data->>page', page.id).eq('data->>source', 'Graph').order('id').range(from, from + 999);
    if (rows.error) throw Error('Database read failed');
    for (const { id, data } of rows.data) if (!data.deleted && data.url) list.push(publicPost(id, data));
    if (rows.data.length < 1000) break;
  }
  return list.sort((a, b) => String(b.published).localeCompare(String(a.published)));
}
