import { z } from 'zod';
import type { Store } from './core.js';

// Sharing a video to Facebook and WhatsApp groups. Neither lets a website post into a group, so the admin presses
// Post there. This keeps the groups, the captions, what has been sent where, and reminds at the chosen time.
// It lives in sync_jobs, which only the server can write.
const table = 'sync_jobs', groupsRow = 'share-groups';
const address = z.string().max(500).regex(/^https:\/\/((www\.|m\.|web\.)?facebook\.com\/groups\/|chat\.whatsapp\.com\/)[^\s]+$/);
const group = z.object({
  id: z.string().uuid(),
  app: z.enum(['facebook', 'whatsapp']),
  name: z.string().trim().min(1).max(100),
  // A WhatsApp group needs no link: WhatsApp asks which chat to send to.
  url: z.union([address, z.literal('')])
}).refine(g => g.app === 'whatsapp' || g.url.includes('facebook.com/'), 'A Facebook group needs its link');
const plan = z.object({
  id: z.string().uuid(),
  title: z.string().max(300),
  link: z.string().max(600).regex(/^https:\/\/(theminigiggles\.com|(www\.)?facebook\.com)\//),
  caption: z.string().max(5000),
  groups: z.array(z.string().uuid()).min(1).max(100),
  at: z.string().datetime().optional()
});
export type Group = z.infer<typeof group>;
export type Share = z.infer<typeof plan> & { sent: Record<string, string>; waiting: 'yes' | 'no'; reminded?: string; made: string };

const state = (s: Pick<Share, 'groups' | 'sent'>) => s.groups.every(g => s.sent[g]) ? 'no' : 'yes';
async function one(s: Store, id: string) {
  const row = await s.get(table, 'share-' + z.string().uuid().parse(id));
  if (!row) throw Error('This share no longer exists');
  return row.data as Share;
}

export async function list(s: Store) {
  const { data, error } = await s.db.from(table).select('id,data').eq('owner', s.owner).like('id', 'share-%').neq('id', groupsRow).order('updated_at', { ascending: false }).limit(200);
  if (error) throw Error('Database read failed');
  return { groups: ((await s.get(table, groupsRow))?.data.groups || []) as Group[], shares: (data as { data: Share }[]).map(r => r.data) };
}
export async function saveGroups(s: Store, b: any) {
  const groups = z.array(group).max(100).parse(b.groups);
  await s.put(table, { groups }, groupsRow);
  return { groups };
}
export async function save(s: Store, b: any) {
  const v = plan.parse(b.share), id = 'share-' + v.id, old = (await s.get(table, id))?.data as Share | undefined;
  const sent = old?.sent || {};
  // A new time asks for a new reminder.
  const share: Share = { ...v, sent, waiting: state({ groups: v.groups, sent }), made: old?.made || new Date().toISOString(), ...(old?.reminded && old.at === v.at ? { reminded: old.reminded } : {}) };
  await s.put(table, share, id);
  return { share };
}
export async function sent(s: Store, b: any) {
  const share = await one(s, b.id), to = z.string().uuid().parse(b.group);
  share.sent = { ...share.sent, [to]: new Date().toISOString() };
  share.waiting = state(share);
  await s.put(table, share, 'share-' + share.id);
  return { share };
}
export async function remove(s: Store, b: any) {
  const { error } = await s.db.from(table).delete().eq('owner', s.owner).eq('id', 'share-' + z.string().uuid().parse(b.id));
  if (error) throw Error('Database write failed');
  return { ok: true };
}

// Run by the scheduled job: one message for each share whose time has come.
export async function remind(db: Store['db'], open: (owner: string) => Store, tell: (owner: string, share: Share) => Promise<void>, now = new Date()) {
  const { data, error } = await db.from(table).select('owner,id,data').like('id', 'share-%').eq('data->>waiting', 'yes').is('data->>reminded', null).lte('data->>at', now.toISOString()).limit(5);
  if (error) throw Error('Database read failed');
  let done = 0;
  for (const row of data as { owner: string; id: string; data: Share }[]) {
    const s = open(row.owner);
    // Marked first, so a second run never sends the same reminder.
    await s.put(table, { ...row.data, reminded: now.toISOString() }, row.id);
    try {
      await tell(row.owner, row.data);
      done++;
    } catch (e) {
      console.error(e);
      await s.put(table, row.data, row.id);
    }
  }
  return done;
}
