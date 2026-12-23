import { active, graph, type Store } from './core.js';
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
    if (!a) continue;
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
      thumb: a.media?.image?.src || p.full_picture,
      type: a.type,
      status: 'Published',
      source: 'Graph'
    };
    for (const [k, v] of Object.entries({
      likes: p.likes?.summary?.total_count,
      reactions: p.reactions?.summary?.total_count,
      comments: p.comments?.summary?.total_count,
      // Meta leaves shares out when a post has none.
      shares: counted ? p.shares?.count ?? 0 : undefined
    })) if (typeof v === 'number') record[k] = v;
    if (video && /^\d+$/.test(video)) {
      try {
        const v = await graph(video, t, {
          fields: 'id,length,title,description,format'
        });
        record.duration = v.length;
        record.title = v.title || record.title;
        const f = v.format?.at(-1);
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
        const names: Record<string, string> = /reel/i.test(a.type) ? {
          post_video_view_time: 'watch',
          blue_reels_play_count: 'plays',
          post_impressions_unique: 'reach',
          post_video_avg_time_watched: 'avgWatch'
        } : {
          total_video_views: 'views',
          total_video_view_total_time: 'watch',
          total_video_avg_time_watched: 'avgWatch'
        };
        const read = async (metric: string) => {
          const metrics = await graph(video + '/video_insights', t, {
            metric
          });
          for (const m of metrics.data) if (names[m.name] && typeof m.values?.[0]?.value === 'number') record[names[m.name]] = m.values[0].value;
        };
        try {
          await read(Object.keys(names).join(','));
        } catch (e) {
          if (!String(e).includes('rejected')) throw e;
          partial = true;
          // One retired metric rejects the whole request, so read them one at a time.
          for (const metric of Object.keys(names)) await read(metric).catch(error => {
            if (!String(error).includes('rejected')) throw error;
            refused(metric, error);
          });
        }
      } catch (e) {
        if (!String(e).includes('rejected')) throw e;
        refused('video insights', e);
      }
      // Reels report plays rather than video views.
      if (/reel/i.test(a.type) && record.plays !== undefined) record.views = record.plays;
    }
    await s.put('facebook_posts', record, p.id);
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
