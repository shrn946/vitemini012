import { active, graph, type Store } from './core.js';
import { checkGone } from './gone.js';
import { imagesOf, isVideo, jobOf, oldPictures, savePicture, type Attachment } from './pictures.js';
// Runs on a schedule, with nobody on the site. New posts are looked for each time; the figures of recent ones once a day.
export async function autoCheck(s: Store, until: number) {
  const { id } = await active(s);
  const done = (await s.get('sync_jobs', id))?.data.completed || 0;
  return Date.now() - done > 20 * 3600000 ? autoSync(s, until) : refresh(s, until);
}
// The unattended "Sync latest": takes new posts until it is done or `until` passes, then carries on next run.
export async function autoSync(s: Store, until: number) {
  const { id } = await active(s);
  const before = (await s.get('sync_jobs', id))?.data;
  let cursor: string | undefined = before?.mode === 'latest' ? before.next || undefined : undefined,
    added = 0;
  do {
    const job = await sync(s, 'latest', cursor);
    cursor = job.next || undefined;
    added = job.count;
  } while (cursor && Date.now() < until);
  // A half-finished manual sync of another kind keeps its place, so Resume still works.
  if (before?.next && before.mode !== 'latest') await s.put('sync_jobs', before, id);
  return { added, more: Boolean(cursor) };
}
const pause = 2 * 60000;
// Runs when someone opens the website or has the admin app open. At most once in two minutes it asks Facebook, in one small
// request, whether the newest posts include an unknown video or picture, and only then does a full sync. A video saved while
// Facebook was still processing it has no cover yet, so it is read again during its first day.
export async function refresh(s: Store, until: number) {
  const now = Date.now();
  const mark = { at: new Date(now).toISOString() };
  const claim = await s.db.from('sync_jobs').update({ data: mark }).eq('owner', s.owner).eq('id', 'website')
    .lt('data->>at', new Date(now - pause).toISOString()).select('id');
  if (claim.error) throw Error('Database write failed');
  if (!claim.data.length) {
    // No row yet on the very first visit; a clash means another visitor is already checking.
    const first = await s.db.from('sync_jobs').insert({ owner: s.owner, id: 'website', data: mark });
    if (first.error) return { added: 0 };
  }
  const found = await newer(s, until, now);
  // `added` counts every change, so an open page loads its list again when a deleted video went away.
  found.added += await checkGone(s, until).catch(e => (console.error('deleted posts', e), 0));
  // The first time, the old image posts are brought in too, as many as there is time for.
  const { id } = await active(s);
  if ((await s.get('sync_jobs', jobOf(id)))?.data.completed) return found;
  const old = await oldPictures(s, until).catch(() => ({ added: 0 }));
  return { ...found, added: found.added + old.added };
}
async function newer(s: Store, until: number, now: number) {
  const { id, access_token } = await active(s);
  const newest = await graph(id + '/published_posts', access_token, { limit: '10', fields: 'id,attachments{type,target,media,subattachments{type,target,media}}' });
  const ids: string[] = newest.data.filter((p: { attachments?: { data: Attachment[] } }) => p.attachments?.data.some(isVideo) || imagesOf(p.attachments?.data).length).map((p: { id: string }) => p.id);
  const known = await s.db.from('facebook_posts').select('id,data').eq('owner', s.owner).in('id', ids);
  if (known.error) throw Error('Database read failed');
  const job = (await s.get('sync_jobs', id))?.data;
  const unfinished = job?.mode === 'latest' && !!job.next;
  const bare = known.data.some(({ data: p }) => !p.images && !p.thumb && Date.parse(p.published) > now - 20 * 3600000);
  if (known.data.length === ids.length && !unfinished && !bare) return { added: 0 };
  return autoSync(s, until);
}
// Facebook labels Reels as ordinary videos in a post, so ask for both kinds: it leaves out what does not apply.
const videoMetrics = ['total_video_views', 'total_video_view_total_time', 'total_video_avg_time_watched', 'total_video_reactions_by_type_total',
  'fb_reels_total_plays', 'blue_reels_play_count', 'post_video_view_time', 'post_video_avg_time_watched', 'post_video_likes_by_reaction_type', 'post_video_social_actions'];
export function readStats(got: Record<string, unknown>) {
  const number = (...names: string[]) => names.map(n => got[n]).find(v => typeof v === 'number') as number | undefined;
  // Counts split by kind, such as { REACTION_LIKE: 5, REACTION_LOVE: 2 }. An empty one means nobody did it.
  const group = (...names: string[]) => names.map(n => got[n]).find(v => v && typeof v === 'object') as Record<string, number> | undefined;
  const total = (g: Record<string, number> | undefined, kind = /./) => g && Object.entries(g).reduce((sum, [k, n]) => kind.test(k) ? sum + n : sum, 0);
  const reactions = group('post_video_likes_by_reaction_type', 'total_video_reactions_by_type_total'), social = group('post_video_social_actions');
  const plays = number('fb_reels_total_plays', 'blue_reels_play_count');
  return Object.fromEntries(Object.entries({
    plays,
    views: plays ?? number('total_video_views'),
    watch: number('post_video_view_time', 'total_video_view_total_time'),
    avgWatch: number('post_video_avg_time_watched', 'total_video_avg_time_watched'),
    likes: total(reactions, /(^|_)like$/i),
    reactions: total(reactions),
    comments: total(social, /comment/i),
    shares: total(social, /share/i)
  }).filter(([, v]) => v !== undefined)) as Record<string, number>;
}
export async function sync(s: Store, mode: string, cursor?: string) {
  const {
    id,
    access_token: t
  } = await active(s);
  const last = (await s.get('sync_jobs', id))?.data;
  const since: Record<string, string> = mode === 'latest' && last?.completed ? {
    since: String(Math.floor(last.completed / 1000) - 86400)
  } : {};
  const fields = 'id,message,created_time,permalink_url,full_picture,attachments{type,target,title,media,subattachments{type,target,title,media}}';
  const params: Record<string, string> = {
    ...since,
    limit: '3',
    ...(cursor ? {
      after: cursor
    } : {})
  };
  const counts = ',reactions.limit(0).summary(true),comments.limit(0).summary(true),shares';
  const likes = ',reactions.type(LIKE).limit(0).summary(total_count).as(likes)';
  let page,
    partial = false,
    counted = false;
  // Facebook's error code for each thing it refused, so the app can say why columns are empty.
  const denied: Record<string, string> = { ...(cursor ? last?.denied : {}) };
  const refused = (what: string, error: unknown) => {
    partial = true;
    denied[what] = String(error).match(/\((\d+)\)/)?.[1] || 'unknown';
  };
  // Ask for as much as the Page permits, dropping optional fields when Meta refuses them.
  for (const extra of [counts + likes, counts, ',shares', '']) {
    try {
      page = await graph(id + '/published_posts', t, {
        ...params,
        fields: fields + extra
      });
      counted = extra !== '';
      break;
    } catch (e) {
      if (!extra || !String(e).includes('(100)') && !String(e).includes('(10)')) throw e;
      if (extra !== counts + likes) refused('reactions and comments', e);
      else partial = true;
    }
  }
  let count = 0;
  for (const p of page.data) {
    const list = (p.attachments?.data || []).flatMap((a: any) => a.subattachments?.data || [a]);
    const a = list.find((v: any) => /video|reel/i.test(v.type));
    if (!a) {
      if (await savePicture(s, id, p)) count++;
      continue;
    }
    const video = a.target?.id,
      old = (await s.get('facebook_posts', p.id))?.data;
    const record: any = {
      ...old,
      page: id,
      post: p.id,
      video,
      title: a.title || old?.title,
      description: p.message || '',
      published: p.created_time,
      url: p.permalink_url,
      thumb: a.media?.image?.src || p.full_picture || old?.thumb,
      type: a.type,
      status: 'Published',
      source: 'Graph'
    };
    const fresh = new Set<string>();
    for (const [k, v] of Object.entries({
      likes: p.likes?.summary?.total_count,
      reactions: p.reactions?.summary?.total_count,
      comments: p.comments?.summary?.total_count,
      // Meta leaves shares out when a post has none.
      shares: counted ? p.shares?.count ?? 0 : undefined
    })) if (typeof v === 'number') {
      record[k] = v;
      fresh.add(k);
    }
    if (!p.shares) fresh.delete('shares');
    if (video && /^\d+$/.test(video)) {
      try {
        const v = await graph(video, t, {
          fields: 'id,length,title,description,format,picture'
        });
        record.duration = v.length;
        record.title = v.title || record.title;
        const f = v.format?.at(-1);
        record.thumb ||= f?.picture || v.picture;
        if (f) {
          record.width = f.width;
          record.height = f.height;
        }
        await s.put('facebook_videos', {
          duration: v.length,
          title: v.title
        }, video);
      } catch (e) {
        if (!String(e).includes('rejected')) throw e;
        partial = true;
      }
      try {
        const got: Record<string, unknown> = {};
        const read = async (metric: string) => {
          const metrics = await graph(video + '/video_insights', t, { metric });
          for (const m of metrics.data) got[m.name] ??= m.values?.[0]?.value;
        };
        // Metrics Facebook has already called invalid in this sync are not asked for again.
        const wanted = videoMetrics.filter(m => denied[m] !== '100');
        try {
          await read(wanted.join(','));
        } catch (e) {
          if (!String(e).includes('rejected')) throw e;
          partial = true;
          // One retired metric rejects the whole request, so read them one at a time.
          const failed: [string, unknown][] = [];
          for (const metric of wanted) await read(metric).catch(error => {
            if (!String(error).includes('rejected')) throw error;
            failed.push([metric, error]);
          });
          // When every one fails, the video is the problem rather than the metrics.
          if (failed.length === wanted.length) refused('video insights', e);
          else for (const [metric, error] of failed) refused(metric, error);
        }
        const stats = readStats(got);
        if (!Object.keys(stats).length && !denied['video insights']) {
          partial = true;
          denied['video insights'] = 'none';
        }
        // The post's own counts win; these fill in what the post did not give.
        for (const [k, v] of Object.entries(stats)) if (!fresh.has(k)) record[k] = v;
      } catch (e) {
        if (!String(e).includes('rejected')) throw e;
        refused('video insights', e);
      }
    }
    // Asking Facebook takes a while. A title saved in the admin app meanwhile must not be lost.
    const web = (await s.get('facebook_posts', p.id))?.data.web;
    await s.put('facebook_posts', web ? { ...record, web } : record, p.id);
    await s.put('video_insights', {
      post: p.id,
      views: record.views,
      watch: record.watch,
      reactions: record.reactions
    });
    count++;
  }
  const next = page.paging?.next ? page.paging.cursors?.after : null;
  const job = {
    mode,
    next,
    count: count + (cursor ? last?.count || 0 : 0),
    partial: partial || Boolean(cursor && last?.partial),
    denied,
    completed: next ? last?.completed : Date.now()
  };
  await s.put('sync_jobs', job, id);
  return job;
}
