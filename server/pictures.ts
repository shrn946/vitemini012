import { active, graph, type Store } from './core.js';
// Image posts are saved next to the videos, in the same table. What tells them apart is that only they have `images`.
export type Attachment = { type?: string; target?: { id?: string }; media?: { image?: { src?: string } }; subattachments?: { data: Attachment[] } };
export const isVideo = (a: Attachment): boolean => /video|reel/i.test(a.type || '') || !!a.subattachments?.data.some(isVideo);
// Every picture of a post, in order. Posts with a video, shared links, and new cover or profile photos give none.
export function imagesOf(list: Attachment[] = []) {
  if (list.some(isVideo)) return [];
  return list.filter(a => /^(photo|album|new_album)$/i.test(a.type || ''))
    .flatMap(a => a.subattachments?.data.length ? a.subattachments.data : [a])
    .flatMap(a => a.media?.image?.src && /^\d+$/.test(a.target?.id || '') ? [{ id: a.target!.id!, src: a.media.image.src }] : []);
}
export async function savePicture(s: Store, page: string, p: any) {
  const images = imagesOf(p.attachments?.data);
  if (!images.length) return false;
  const old = (await s.get('facebook_posts', p.id))?.data;
  const counts = { likes: p.likes?.summary?.total_count, reactions: p.reactions?.summary?.total_count, comments: p.comments?.summary?.total_count, shares: p.shares?.count };
  await s.put('facebook_posts', {
    ...old, page, post: p.id, type: 'photo', images,
    description: p.message || '', published: p.created_time, url: p.permalink_url, thumb: images[0].src, status: 'Published', source: 'Graph',
    ...Object.fromEntries(Object.entries(counts).filter(([, n]) => typeof n === 'number'))
  }, p.id);
  return true;
}
const fields = 'id,message,created_time,permalink_url,attachments{type,target,media,subattachments{type,target,media}}';
const counts = ',reactions.limit(0).summary(true),comments.limit(0).summary(true),shares';
export const jobOf = (page: string) => page + ':pictures';
// Goes through all posts once for their pictures only. Videos are skipped without asking for their figures, so this is quick.
// It stops when `until` passes and carries on from there next time.
export async function oldPictures(s: Store, until: number, restart = false) {
  const { id, access_token } = await active(s), job = (await s.get('sync_jobs', jobOf(id)))?.data;
  let next: string | undefined = restart ? undefined : job?.next || undefined,
    count: number = next ? job!.count : 0,
    added = 0;
  do {
    const ask = (extra: string) => graph(id + '/published_posts', access_token, { limit: '25', fields: fields + extra, ...(next ? { after: next } : {}) });
    // The pictures matter more than the figures, so go on without those when Meta refuses them.
    const page = await ask(counts).catch(e => /\((10|100)\)/.test(String(e)) ? ask('') : Promise.reject(e));
    const saved = await Promise.all(page.data.map((p: any) => savePicture(s, id, p)));
    const now = saved.filter(Boolean).length;
    added += now;
    count += now;
    next = page.paging?.next ? page.paging.cursors?.after : undefined;
    await s.put('sync_jobs', { count, next, completed: next ? undefined : Date.now() }, jobOf(id));
  } while (next && Date.now() < until);
  return { added, count, next };
}
