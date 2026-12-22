import { active, graph, type Store } from './core.js';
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
  let page,
    partial = false;
  try {
    page = await graph(id + '/published_posts', t, {
      ...params,
      fields: fields + ',reactions.limit(0).summary(true),comments.limit(0).summary(true),shares'
    });
  } catch (e) {
    if (!String(e).includes('(100)') && !String(e).includes('(10)')) throw e;
    partial = true;
    page = await graph(id + '/published_posts', t, {
      ...params,
      fields
    });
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
      reactions: p.reactions?.summary?.total_count,
      comments: p.comments?.summary?.total_count,
      shares: p.shares?.count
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
        const metrics = await graph(video + '/video_insights', t, {
          metric: Object.keys(names).join(',')
        });
        for (const m of metrics.data) if (names[m.name] && typeof m.values?.[0]?.value === 'number') record[names[m.name]] = m.values[0].value;
      } catch (e) {
        if (!String(e).includes('rejected')) throw e;
        partial = true;
      }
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
    completed: next ? last?.completed : Date.now()
  };
  await s.put('sync_jobs', job, id);
  return job;
}
