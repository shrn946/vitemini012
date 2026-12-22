import { admin, env, send, store, type Req, type Res, fail } from '../server/core.js';
import { processJob } from '../server/queue.js';
export default async function cron(req: Req, res: Res) {
  if (!env.CRON_SECRET || req.headers.authorization !== 'Bearer ' + env.CRON_SECRET) return send(res, {}, 401);
  if (env.ENABLE_META_WRITES !== 'true' || env.VERCEL_ENV === 'preview') return send(res, {
    disabled: true
  });
  try {
    const db = admin();
    await db.from('upload_queue').update({
      state: 'uncertain'
    }).eq('state', 'sending').lt('updated_at', new Date(Date.now() - 300000).toISOString());
    const {
      data,
      error
    } = await db.rpc('claim_job');
    if (error) throw error;
    if (data?.[0]) await processJob(store(data[0].owner), data[0]);
    if (!data?.length) {
      const expired = await db.rpc('expired_staging');
      if (expired.error) throw expired.error;
      if (expired.data?.length) {
        const cleanup = await db.storage.from('staging').remove(expired.data.map((r: {path:string}) => r.path));
        if (cleanup.error) throw cleanup.error;
      }
    }
    send(res, {
      processed: data?.length
    });
  } catch (e) {
    fail(res, e);
  }
}
