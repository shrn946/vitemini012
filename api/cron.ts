import { admin, env, send, store, type Req, type Res, fail } from '../server/core.js';
import { processJob } from '../server/queue.js';
import { autoCheck } from '../server/meta.js';
import { shareDue } from '../server/mail.js';
import { remind } from '../server/shares.js';
export default async function cron(req: Req, res: Res) {
  if (!env.CRON_SECRET || req.headers.authorization !== 'Bearer ' + env.CRON_SECRET) return send(res, {}, 401);
  if (env.VERCEL_ENV === 'preview') return send(res, {
    disabled: true
  });
  const started = Date.now();
  // New videos are read from Facebook even when publishing is switched off.
  async function pull(db: ReturnType<typeof admin>) {
    const { data, error } = await db.from('facebook_connections').select('owner').eq('id', 'main').limit(2);
    if (error) throw error;
    if (data.length !== 1) return;
    return autoCheck(store(data[0].owner), started + 35000);
  }
  try {
    const db = admin();
    // A failed reminder is tried again on the next run and never stops the rest of the job.
    await remind(db, store, (owner, share) => shareDue(store(owner), share)).catch(console.error);
    if (env.ENABLE_META_WRITES !== 'true') return send(res, { synced: await pull(db) });
    await db.from('upload_queue').update({
      state: 'uncertain'
    }).eq('state', 'sending').lt('updated_at', new Date(Date.now() - 300000).toISOString());
    // Several scheduled videos can go live in a day, so check as many as there is time for.
    let data;
    do {
      const claimed = await db.rpc('claim_job');
      if (claimed.error) throw claimed.error;
      data = claimed.data;
      if (data?.[0]) await processJob(store(data[0].owner), data[0]);
    } while (data?.length && Date.now() - started < 8000);
    if (!data?.length) {
      const expired = await db.rpc('expired_staging');
      if (expired.error) throw expired.error;
      if (expired.data?.length) {
        const cleanup = await db.storage.from('staging').remove(expired.data.map((r: {path:string}) => r.path));
        if (cleanup.error) throw cleanup.error;
      }
    }
    send(res, {
      processed: data?.length,
      synced: await pull(db)
    });
  } catch (e) {
    fail(res, e);
  }
}
