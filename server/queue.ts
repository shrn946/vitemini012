import { z } from 'zod';
import { active, graph, type Store, writes } from './core.js';
const metadata = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(5000)
});
export async function enqueue(s: Store, b: unknown) {
  writes();
  const {
    id,
    local,
    original,
    kind,
    due,
    hash,
    title,
    description
  } = metadata.extend({
    id: z.string().uuid(),
    local: z.string().uuid(),
    original: z.string().optional(),
    kind: z.enum(['Reel', 'Video']),
    due: z.string().datetime(),
    hash: z.string().regex(/^[a-f0-9]{64}$/),
    confirmed: z.literal(true)
  }).parse(b);
  const page = await active(s),
    clip = (await s.get('local_videos', local))?.data;
  if (!clip || clip.missing || clip.hash !== hash) throw Error('Invalid local video');
  const {
    data: matches,
    error: matchError
  } = await s.db.from('video_matches').select('post_id').eq('owner', s.owner).eq('local_id', local).eq('data->>status', 'confirmed');
  if (matchError) throw Error('Database match check failed');
  if (matches?.length && !original) throw Error('Already linked. Use re-upload.');
  const snapshot = original ? (await s.get('facebook_posts', original))?.data : null;
  const version = original ? (await s.get('seo_versions', z.string().uuid().parse((b as any).version)))?.data : null;
  if (original && (!snapshot || snapshot.deleted || !version?.model || version.local !== local || !matches?.some(m => m.post_id === original))) throw Error('Missing original or SEO draft');
  const path = s.owner + '/' + id;
  const {
    data
  } = await s.db.storage.from('staging').list(s.owner, {
    search: id
  });
  if (!data?.some(f => f.name === id && Number(f.metadata?.size) === clip.size)) throw Error('Storage verification failed');
  const payload = {
    local,
    original,
    snapshot,
    hash,
    kind,
    path,
    page: page.id,
    title,
    description
  };
  const {
    error
  } = await s.db.from('upload_queue').insert({
    owner: s.owner,
    id,
    data: payload,
    due
  });
  if (error) {
    if (error.code === '23505' && !(await s.get('upload_queue', id))) await cleanup(s, path);
    throw Error(error.code === '23505' ? 'Already queued' : 'Queue insert failed');
  }
  await s.put('scheduled_posts', {
    due,
    local
  }, id);
  return {
    id
  };
}
export async function control(s: Store, input: unknown) {
  const {
    id,
    op,
    due
  } = z.object({
    id: z.string().uuid(),
    op: z.enum(['pause', 'resume', 'cancel', 'retry', 'reschedule']),
    due: z.string().datetime().optional()
  }).parse(input);
  const allowed = {
    pause: ['queued'],
    resume: ['paused'],
    cancel: ['paused', 'queued', 'failed'],
    retry: ['failed'],
    reschedule: ['queued', 'paused']
  };
  const change = op === 'reschedule' ? {
    due: z.string().datetime().parse(due)
  } : {
    state: op === 'pause' ? 'paused' : op === 'cancel' ? 'cancelled' : 'queued'
  };
  const {
    data
  } = await s.db.from('upload_queue').update(change).eq('owner', s.owner).eq('id', id).in('state', allowed[op]).select().single();
  if (!data) throw Error('Cannot change this job in its current state');
  await s.put('scheduled_posts', {
    local: data.data.local,
    due: data.due,
    state: data.state
  }, id);
  if (op === 'cancel') await cleanup(s, data.data.path);
  return {
    ok: true
  };
}
async function cleanup(s: Store, path: string) {
  const {
    error
  } = await s.db.storage.from('staging').remove([path]);
  if (error) await s.put('notifications', {
    message: 'Storage cleanup pending',
    path
  });
}
export async function processJob(s: Store, job: any) {
  const {
    id,
    data: d
  } = job;
  let committed = job.state === 'checking';
  async function finish(state: string, message: string) {
    const {
      error
    } = await s.db.from('upload_queue').update({
      state,
      data: {
        ...d,
        message
      },
      ...(state === 'verify' ? {
        due: new Date(Date.now() + 60000).toISOString()
      } : {})
    }).eq('owner', s.owner).eq('id', id).eq('state', job.state);
    if (error) throw Error('Queue state update failed');
    if (state !== 'verify') {
      await s.put('upload_history', {
        ...d,
        state,
        message,
        job: id
      });
      await s.put('notifications', {
        message: d.title + ' · ' + message
      });
    }
  }
  try {
    writes();
    const p = await active(s),
      token = p.access_token;
    if (p.id !== d.page) throw Error('Invalid Page');
    if (!committed) {
      const settings = (await s.get('app_settings'))?.data;
      const start = new Date(Date.now() - 86400000).toISOString();
      const {
        count,
        error
      } = await s.db.from('upload_queue').select('id', {
        head: true,
        count: 'exact'
      }).eq('owner', s.owner).in('state', ['published', 'verify', 'checking', 'uncertain', 'sending']).gte('updated_at', start);
      if (error || count == null) throw Error();
      if (count > Math.min(30, settings?.limit || 3)) return finish('failed', 'Daily limit reached. Retry later.');
      const signed = await s.db.storage.from('staging').createSignedUrl(d.path, 3600);
      if (!signed.data) throw Error();
      const file_url = signed.data.signedUrl;
      const meta = {
        title: d.title,
        description: d.description
      };
      if (d.kind === 'Reel') {
        const init = await graph(p.id + '/video_reels', token, {
          upload_phase: 'start'
        }, 'POST');
        const url = new URL(init.upload_url);
        if (url.protocol !== 'https:' || url.hostname !== 'rupload.facebook.com') throw Error();
        const r = await fetch(url, {
          method: 'POST',
          headers: {
            Authorization: 'OAuth ' + token,
            file_url
          },
          redirect: 'error',
          signal: AbortSignal.timeout(20000)
        });
        if (!r.ok || !(await r.json()).success) throw Error();
        d.remote = init.video_id;
        committed = true;
        await graph(p.id + '/video_reels', token, {
          ...meta,
          video_id: d.remote,
          upload_phase: 'finish',
          video_state: 'PUBLISHED'
        }, 'POST');
      } else {
        committed = true;
        d.remote = (await graph(p.id + '/videos', token, {
          file_url,
          ...meta
        }, 'POST')).id;
      }
      return finish('verify', 'Awaiting publication');
    }
    const list = await graph(p.id + '/published_posts', token, {
      fields: 'id,created_time,permalink_url,attachments{target}',
      limit: '50'
    });
    const post = list.data.find((r: any) => r.attachments?.data?.some((a: any) => a.target?.id === String(d.remote)));
    if (!post) {
      d.attempts = (d.attempts || 0) + 1;
      return finish(d.attempts >= 30 ? 'uncertain' : 'verify', 'Publication unverified. Inspect Page before further action.');
    }
    d.post = post.id;
    await s.put('facebook_posts', {
      title: d.title,
      description: d.description,
      page: p.id,
      post: post.id,
      video: d.remote,
      published: post.created_time,
      url: post.permalink_url,
      status: 'Published',
      source: 'Graph'
    }, post.id);
    await s.put('video_matches', {
      local: d.local,
      post: post.id,
      status: 'confirmed'
    }, d.local + ':' + post.id);
    await finish('published', 'Verified on Facebook');
    await cleanup(s, d.path);
  } catch {
    await finish(committed ? 'uncertain' : 'failed', committed ? 'Check Facebook manually. Automatic retry blocked.' : 'Upload preparation failed. Check connection and storage.');
  }
}
