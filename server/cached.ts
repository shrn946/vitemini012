import { dangerouslyDeleteByTag } from '@vercel/functions';
// Vercel keeps copies of pages, lists and pictures. Each copy carries these names, so it can be thrown away when a post goes.
export const lists = 'posts';
export const tagOf = (id: string) => 'post-' + id.split('_').pop();
export async function forget(ids: string[]) {
  // The post is already gone from the database, so a failure here only means that a copy lives a little longer.
  if (ids.length) await dangerouslyDeleteByTag([lists, ...ids.map(tagOf)]).catch(e => console.error('saved copies', e));
}
