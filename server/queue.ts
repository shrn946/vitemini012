import { z } from 'zod';
import { active, graph, refused, required, type Store, writes } from './core.js';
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
// One file from the Upload Report, sent to Facebook straight away instead of waiting for the daily queue.
export async function direct(s: Store, b: unknown) {
  writes();
  const v = metadata.extend({
    id: z.string().uuid(),
    hash: z.string().regex(/^[a-f0-9]{64}$/),
    size: z.number().int().positive(),
    name: z.string().max(300),
    again: z.boolean(),
    at: z.string().datetime().optional(),
    cover: z.string().regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/).max(3000000).optional(),
    confirmed: z.literal(true)
  }).parse(b);
  const page = await active(s),
    path = s.owner + '/' + v.id;
  const listed = await s.db.storage.from('staging').list(s.owner, { search: v.id });
  if (!listed.data?.some(f => f.name === v.id && Number(f.metadata?.size) === v.size)) throw Error('Storage verification failed');
  // Facebook takes a time from 10 minutes to 29 days ahead and then publishes the video by itself.
  const ahead = v.at ? Date.parse(v.at) - Date.now() : 0;
  if (v.at && (ahead < 11 * 60000 || ahead > 29 * 86400000)) {
    await cleanup(s, path);
    throw Error('Invalid time. Choose at least 20 minutes and at most 29 days from now.');
  }
  const past = await s.db.from('upload_queue').select('id').eq('owner', s.owner).eq('data->>hash', v.hash).eq('state', 'published').limit(1);
  if (past.error || past.data.length && !v.again) {
    await cleanup(s, path);
    throw Error(past.error ? 'Database read failed' : 'Already uploaded. Use Upload again.');
  }
  const data = { hash: v.hash, name: v.name, kind: 'Reel', path, page: page.id, title: v.title, description: v.description, ...(v.at ? { at: v.at } : {}), ...(v.cover ? { cover: 'waiting' } : {}) };
  // The database allows one unfinished upload per file, so a second press cannot post it twice.
  const { error } = await s.db.from('upload_queue').insert({ owner: s.owner, id: v.id, data, state: 'sending' });
  if (error) {
    if (!(await s.get('upload_queue', v.id))) await cleanup(s, path);
    throw Error(error.code === '23505' ? 'Already being uploaded or scheduled' : 'Queue insert failed');
  }
  // Kept apart from the queue, which the app reads often. It goes away together with the staged file.
  if (v.cover) await s.put('video_fingerprints', { image: v.cover }, 'cover:' + v.id);
  await processJob(s, { id: v.id, state: 'sending', data });
  return result(s, v.id);
}
async function result(s: Store, id: string) {
  const job = await s.get('upload_queue', id);
  if (job?.state === 'failed') await cleanup(s, job.data.path);
  return { state: job?.state, message: job?.data.message, post: job?.data.post };
}
// Looks on the Page for a video that was just sent.
export async function confirm(s: Store, input: any) {
  const id = z.string().uuid().parse(input.id);
  const job = await s.get('upload_queue', id);
  if (job?.state === 'verify' && Date.parse(job.data.at) > Date.now()) return result(s, id);
  const { data, error } = await s.db.from('upload_queue').update({ state: 'checking' }).eq('owner', s.owner).eq('id', id).in('state', ['verify', 'uncertain']).select();
  if (error) throw Error('Database write failed');
  if (data[0]) await processJob(s, data[0]);
  return result(s, id);
}
// The person looked on Facebook and the video is not there, so the file may be sent again.
export async function release(s: Store, input: any) {
  const b = z.object({ id: z.string().uuid(), confirmed: z.literal(true) }).parse(input);
  const { data, error } = await s.db.from('upload_queue').update({ state: 'cancelled' }).eq('owner', s.owner).eq('id', b.id).eq('state', 'uncertain').select();
  if (error || !data.length) throw Error('Cannot change this upload in its current state');
  await cleanup(s, data[0].data.path);
  return { ok: true };
}
// Takes a scheduled video back from Facebook. Once its time has come it may be live, so it is no longer touched here.
export async function cancel(s: Store, input: any) {
  writes();
  const b = z.object({ id: z.string().uuid(), confirmed: z.literal(true) }).parse(input);
  const job = await s.get('upload_queue', b.id), page = await active(s);
  if (job?.state !== 'verify' || job.data.page !== page.id || !/^\d+$/.test(job.data.remote || '') || !(Date.parse(job.data.at) > Date.now() + 60000)) throw Error('Cannot cancel this video any more. Look at it on Facebook.');
  const gone = await graph(job.data.remote, page.access_token, {}, 'DELETE');
  if (gone !== true && !gone.success) throw Error('Cannot verify that Facebook cancelled it. Look in Meta Business Suite.');
  const { error } = await s.db.from('upload_queue').update({ state: 'cancelled' }).eq('owner', s.owner).eq('id', b.id).eq('state', 'verify').select();
  if (error) throw Error('Database write failed');
  await cleanup(s, job.data.path);
  return { ok: true };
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
// Facebook sets a cover only in a separate step after the video. A refusal never harms the video itself.
async function setCover(s: Store, id: string, d: any, token: string) {
  if (d.cover !== 'waiting') return;
  try {
    const image = (await s.get('video_fingerprints', 'cover:' + id))?.data.image;
    if (!image) throw Error('Missing cover');
    const form = new FormData();
    form.set('is_preferred', 'true');
    form.set('source', new Blob([Buffer.from(image.split(',')[1], 'base64')], { type: 'image/jpeg' }), 'cover.jpg');
    const r = await fetch('https://graph.facebook.com/' + required('META_GRAPH_API_VERSION') + '/' + d.remote + '/thumbnails', { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: form, signal: AbortSignal.timeout(8000) });
    const answer = await r.json();
    if (!r.ok || !answer.success) throw Error('Cover rejected (' + (answer.error?.code || r.status) + ')');
    d.cover = 'set';
    delete d.coverError;
  } catch (e) {
    console.error(e);
    d.coverError = String(e).match(/\((\d+)\)/)?.[1] || 'no answer';
  }
}
async function cleanup(s: Store, path: string) {
  await s.db.from('video_fingerprints').delete().eq('owner', s.owner).eq('id', 'cover:' + path.split('/').at(-1));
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
        due: d.at && Date.parse(d.at) > Date.now() ? d.at : new Date(Date.now() + 60000).toISOString()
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
      const now = Date.now(), day = 86400000;
      const { data: rows, error } = await s.db.from('upload_queue').select('id,data,created_at,updated_at').eq('owner', s.owner).in('state', ['published', 'verify', 'checking', 'uncertain', 'sending']).gte('updated_at', new Date(now - 30 * day).toISOString());
      if (error || !rows) throw Error();
      // Facebook takes 30 Reels in 24 hours, counted when they are handed over. The person's own limit counts when videos go live.
      const handed = rows.filter(r => Date.parse(r.data.at ? r.created_at : r.updated_at) > now - day).length;
      const date = (t: string) => new Date(t).toLocaleDateString('sv-SE', { timeZone: settings?.zone || 'Asia/Karachi' });
      const live = rows.filter(r => d.at ? date(r.data.at || r.updated_at) === date(d.at) : r.data.at ? Date.parse(r.data.at) > now - day && Date.parse(r.data.at) <= now : Date.parse(r.updated_at) > now - day).length;
      if (handed > 30 || live > Math.min(30, settings?.limit || 3)) return finish('failed', d.at && handed <= 30 ? 'Daily limit reached for that date. Choose another date, or raise the limit in Settings, Upload Settings.' : 'Daily limit reached. Retry later.');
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
          ...(d.at ? { video_state: 'SCHEDULED', scheduled_publish_time: String(Math.floor(Date.parse(d.at) / 1000)) } : { video_state: 'PUBLISHED' })
        }, 'POST');
      } else {
        committed = true;
        d.remote = (await graph(p.id + '/videos', token, {
          file_url,
          ...meta
        }, 'POST')).id;
      }
      await setCover(s, id, d, token);
      return finish('verify', d.at ? 'Scheduled on Facebook' : 'Awaiting publication');
    }
    const list = await graph(p.id + '/published_posts', token, {
      fields: 'id,created_time,permalink_url,attachments{target}',
      limit: '50'
    });
    const post = list.data.find((r: any) => r.attachments?.data?.some((a: any) => a.target?.id === String(d.remote)));
    if (!post) {
      d.attempts = (d.attempts || 0) + 1;
      return finish((d.at ? Date.now() > Date.parse(d.at) + 6 * 3600000 : d.attempts >= 30) ? 'uncertain' : 'verify', 'Publication unverified. Inspect Page before further action.');
    }
    d.post = post.id;
    // Facebook may not take a cover before it has processed the video, so this is the second and last try.
    await setCover(s, id, d, token);
    // A sync may have saved this post already, with its cover and views.
    await s.put('facebook_posts', {
      ...(await s.get('facebook_posts', post.id))?.data,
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
    if (d.local) await s.put('video_matches', {
      local: d.local,
      post: post.id,
      status: 'confirmed'
    }, d.local + ':' + post.id);
    await finish('published', 'Verified on Facebook' + (d.cover === 'waiting' ? '. Facebook did not accept the chosen cover (' + d.coverError + ') and uses its own.' : ''));
    await cleanup(s, d.path);
  } catch (e) {
    console.error(e);
    // A clear refusal while sending means nothing was published.
    const unsure = committed && !(job.state === 'sending' && refused(e));
    const reason = String(e).includes('Meta ') ? ' ' + (e as Error).message : '';
    await finish(unsure ? 'uncertain' : 'failed', (unsure ? 'Check Facebook manually. Automatic retry blocked.' : 'Upload failed, nothing was published. Check connection and storage.') + reason);
  }
}
