import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { env, required, type Store } from './core.js';
import { letter, site } from './letter.js';
import { allPosts, publicPage, seoOf } from './public.js';
const from = 'MiniGiggles <hello@theminigiggles.com>',
  list = 'MiniGiggles subscribers';
const rest = (ms: number) => new Promise(done => setTimeout(done, ms));
type Contact = { id: string; email: string; unsubscribed: boolean };
class Refused extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}
export async function resend(method: string, path: string, body?: object, tries = 3): Promise<any> {
  const r = await fetch('https://api.resend.com' + path, {
    method,
    headers: { Authorization: 'Bearer ' + required('RESEND_API_KEY'), 'Content-Type': 'application/json', 'User-Agent': 'newsletter/1.0' },
    ...(body && { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(20000)
  }).catch(() => {
    throw Error('Cannot tell whether Resend answered. Look at the list of sent emails before you try again.');
  });
  const data = await r.json().catch(() => ({}));
  if (r.ok) return data;
  const quota = /quota/.test(data.name);
  // Too fast: nothing was done, so asking again is safe. Nothing else is ever repeated.
  if (r.status === 429 && !quota && tries > 1) {
    await rest(1100);
    return resend(method, path, body, tries - 1);
  }
  const said = String(data.message || 'error ' + r.status).slice(0, 300);
  throw new Refused(quota ? 'Daily or monthly limit of Resend reached. Try again later.'
    : data.name === 'restricted_api_key' ? 'Cannot use this Resend key. Make one with Full access, save it in Vercel as RESEND_API_KEY and redeploy.'
    : /api key/i.test(said) ? 'Cannot use this Resend key. Check RESEND_API_KEY in Vercel, then redeploy.'
    : /not verified|verify a domain/.test(said) ? 'Cannot send yet: theminigiggles.com is not verified in Resend. Open Domains in Resend.'
    : 'Cannot finish. Resend says: ' + said, r.status);
}
async function every<T extends { id: string }>(path: string) {
  const all: T[] = [];
  for (;;) {
    const page = await resend('GET', path + '?limit=100' + (all.length ? '&after=' + all.at(-1)!.id : ''));
    all.push(...page.data);
    if (!page.has_more || !page.data.length) return all;
  }
}
async function people(s: Store) {
  const all: { email: string; created_at: string }[] = [];
  for (;;) {
    const { data, error } = await s.db.from('site_subscribers').select('email,created_at').order('email').range(all.length, all.length + 999);
    if (error) throw Error(/PGRST205|42P01/.test(error.code) ? 'Database table for subscribers is missing. Run 003_visitors.sql in Supabase first.' : 'Database read failed');
    all.push(...data);
    if (data.length < 1000) return all;
  }
}
const lower = (c: Contact) => c.email.toLowerCase();
export async function subscribers(s: Store) {
  const rows = await people(s);
  let left = new Set<string>(), sent: unknown[] = [], problem: string | undefined;
  if (env.RESEND_API_KEY) try {
    const [contacts, letters] = [await every<Contact>('/contacts'), await resend('GET', '/broadcasts?limit=20')];
    left = new Set(contacts.filter(c => c.unsubscribed).map(lower));
    sent = letters.data.map((b: any) => ({ id: b.id, name: String(b.name || 'Email').replace(/ #\w{8}$/, ''), status: b.status, at: b.sent_at || b.scheduled_at || b.created_at }));
  } catch (e) {
    problem = (e as Error).message;
  }
  return { ready: !!env.RESEND_API_KEY, problem, sent, people: rows.map(r => ({ email: r.email, joined: r.created_at, unsubscribed: left.has(r.email) })) };
}
export async function removeSubscriber(s: Store, b: any) {
  const email = z.string().min(3).max(254).parse(b.email);
  // Resend first: if that fails the address stays in this list and can be deleted again.
  if (env.RESEND_API_KEY) await resend('DELETE', '/contacts/' + encodeURIComponent(email)).catch(e => {
    if (!(e instanceof Refused && e.status === 404)) throw e;
  });
  const { error } = await s.db.from('site_subscribers').delete().eq('email', email);
  if (error) throw Error('Database write failed');
  return { ok: true };
}
const fields = z.object({ subject: z.string().trim().min(1).max(150).regex(/^[^\r\n]*$/), text: z.string().trim().min(1).max(10000), videos: z.number().int().min(0).max(6) });
function read(b: any) {
  const got = fields.safeParse(b);
  if (!got.success) throw Error('Missing subject or message, or one of them is too long');
  // Resend fills in fields written as {{{…}}}, in the subject too.
  if (/\{\{\{/.test(got.data.subject)) throw Error('Cannot use {{{ in the subject');
  return got.data;
}
async function build(s: Store, b: any, unsubscribe: string) {
  const { subject, text, videos } = read(b);
  const page = videos ? await publicPage(s.db) : null;
  if (videos && !page) throw Error('Cannot find the videos. Connect Facebook first, or send without videos.');
  const seo = page && await seoOf(page);
  const cards = page ? (await allPosts(page)).videos.slice(0, videos).map(v => seo ? v : { ...v, page: undefined }) : [];
  return { subject, html: letter(subject, text, cards, unsubscribe) };
}
export const preview = (s: Store, b: any) => build(s, b, site);
export async function test(s: Store, b: any, email?: string) {
  if (!email) throw Error('Missing email address on your account');
  const { subject, html } = await build(s, b, site);
  await resend('POST', '/emails', { from, to: [email], subject: '[Test] ' + subject, html });
  return { email };
}
// The Unsubscribe link of the welcome email. It holds the address and a signature, so nobody can make one for someone else.
const sign = (part: string) => createHmac('sha256', required('TOKEN_ENCRYPTION_KEY')).update('leave:' + part).digest('base64url');
export function leaveLink(email: string) {
  const part = Buffer.from(email).toString('base64url');
  return `${site}/api/site?leave=${part}.${sign(part)}`;
}
export function leaving(token: string) {
  const [part = '', given = ''] = token.split('.'), a = Buffer.from(given), b = Buffer.from(sign(part));
  return a.length === b.length && timingSafeEqual(a, b) ? Buffer.from(part, 'base64url').toString() : null;
}
// Sent once, to a new address. The form is open to everyone, so a daily limit keeps strangers from using it to flood people or use up the mail limit.
const daily = 50;
export async function welcome(db: Store['db'], email: string) {
  if (!env.RESEND_API_KEY) return false;
  const { count, error } = await db.from('site_subscribers').select('email', { count: 'exact', head: true }).gte('created_at', new Date(Date.now() - 864e5).toISOString());
  if (error || (count ?? daily) > daily) return false;
  const page = await publicPage(db).catch(() => null), seo = page && await seoOf(page).catch(() => null);
  const cards = page && seo ? (await allPosts(page).catch(() => ({ videos: [] }))).videos.slice(0, 3) : [];
  const subject = 'Welcome to MiniGiggles!', leave = leaveLink(email);
  const text = 'Hello!\n\nThank you for signing up. We will write to you when there are new funny videos to watch.' + (cards.length ? '\n\nHere are our newest ones:' : '\n\nWatch our videos: ' + site + '/videos');
  await resend('POST', '/emails', {
    from, to: [email], subject, html: letter(subject, text, cards, leave),
    headers: { 'List-Unsubscribe': `<${leave}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }
  });
  return true;
}
// The contact form. Anyone can use it, so each address and the form as a whole have a daily limit.
// The notice in the admin app is what gets counted; the message itself is only in the inbox.
const inbox = 'hello@theminigiggles.com', perPerson = 3, perDay = 30;
const words = z.object({
  name: z.string().trim().min(1).max(80).regex(/^[^\r\n]*$/),
  email: z.string().trim().max(254).email(),
  topic: z.string().trim().max(60).regex(/^[^\r\n]*$/).default(''),
  message: z.string().trim().min(1).max(4000)
});
export async function contact(open: () => Store['db'], b: any): Promise<'sent' | 'invalid' | 'busy'> {
  const got = words.safeParse(b);
  if (!got.success) return 'invalid';
  // A filled hidden field means a bot: answer as usual and send nothing.
  if (b.website) return 'sent';
  required('RESEND_API_KEY');
  const { name, email, topic, message } = got.data, db = open();
  const main = await db.from('facebook_connections').select('owner').eq('id', 'main').limit(1);
  const owner = main.data?.[0]?.owner;
  if (main.error || !owner) throw Error('Database read failed');
  const who = 'contact-' + createHmac('sha256', required('TOKEN_ENCRYPTION_KEY')).update('contact:' + email.toLowerCase()).digest('hex').slice(0, 16) + '-', id = who + randomUUID();
  // The notice is saved before counting, so messages sent at the same moment count each other.
  const saved = await db.from('notifications').insert({ owner, id, data: { message: 'New message from the contact form. Read it in the inbox of ' + inbox + '.' } });
  if (saved.error) throw Error('Database write failed');
  const undo = () => db.from('notifications').delete().eq('owner', owner).eq('id', id);
  try {
    const since = new Date(Date.now() - 864e5).toISOString();
    const many = (start: string) => db.from('notifications').select('id', { count: 'exact', head: true }).eq('owner', owner).like('id', start + '%').gte('created_at', since);
    const [mine, all] = await Promise.all([many(who), many('contact-')]);
    if (mine.error || all.error || mine.count === null || all.count === null) throw Error('Database read failed');
    if (mine.count > perPerson || all.count > perDay) {
      await undo();
      return 'busy';
    }
    // Reply goes to the visitor. Plain text, so nothing they type can act as a link or a picture.
    await resend('POST', '/emails', {
      from: 'MiniGiggles contact form <contact@theminigiggles.com>', to: [inbox], reply_to: email,
      subject: `Contact form: ${topic || 'Message'} (${name})`,
      text: `Name: ${name}\nEmail: ${email}\nAbout: ${topic || '-'}\n\n${message}\n\n--\nSent with the form on ${site}/contact. Reply to this email to answer.`
    });
    return 'sent';
  } catch (e) {
    await undo();
    throw e;
  }
}
// Makes the list at Resend the same as ours. People who unsubscribed keep that setting: it is never sent from here.
async function match(s: Store, until: number) {
  const rows = await people(s);
  const segment: string = (await every<{ id: string; name: string }>('/segments')).find(x => x.name === list)?.id || (await resend('POST', '/segments', { name: list })).id;
  const known = new Map((await every<Contact>('/contacts')).map(c => [lower(c), c])),
    inside = new Map((await every<Contact>(`/segments/${segment}/contacts`)).map(c => [lower(c), c])),
    wanted = new Set(rows.map(r => r.email));
  const jobs = [
    ...[...inside].filter(([email]) => !wanted.has(email)).map(([, c]) => () => resend('DELETE', `/contacts/${c.id}/segments/${segment}`)),
    ...rows.filter(r => !inside.has(r.email)).map(({ email }) => async () => {
      const old = known.get(email);
      if (old) await resend('POST', `/contacts/${old.id}/segments/${segment}`);
      else await resend('POST', '/contacts', { email, segments: [{ id: segment }] }).catch(e => {
        // One address that Resend does not accept must not stop the email for everybody else.
        if (!(e instanceof Refused && [400, 422].includes(e.status) && /email/i.test(e.message))) throw e;
        refused.push(email);
      });
    })
  ];
  const refused: string[] = [];
  let done = 0;
  for (; done < jobs.length && Date.now() < until; done++) {
    await jobs[done]();
    await rest(120);
  }
  const bad = new Set(refused);
  return { segment, refused: refused.length, left: jobs.length - done, active: rows.filter(r => !known.get(r.email)?.unsubscribed && !bad.has(r.email)).length };
}
// Answers { left } while the list is still being copied: the page then asks again. The email goes out only when it is complete.
export async function sendAll(s: Store, b: any, until = Date.now() + 25000) {
  const mail = read(b);
  const { segment, left, refused, active } = await match(s, until);
  if (left) return { left };
  if (!active) throw Error('No subscribers to send to yet');
  // The same email is sent once a day at most, also when an answer got lost and the button is pressed again.
  const mark = ' #' + createHash('sha256').update(JSON.stringify([new Date().toISOString().slice(0, 10), mail.subject, mail.text, mail.videos])).digest('hex').slice(0, 8);
  if ((await every<{ id: string; name: string }>('/broadcasts')).some(x => x.name?.endsWith(mark))) throw Error('Already sent today: this same email. Change the text to send another one.');
  const { subject, html } = await build(s, b, '{{{RESEND_UNSUBSCRIBE_URL}}}');
  await resend('POST', '/broadcasts', { name: subject + mark, segment_id: segment, from, subject, html, send: true });
  return { left: 0, sent: active, refused };
}

// Tells the admin, at the address they sign in with, that a planned share is due.
export async function shareDue(s: Store, share: { id: string; title: string; link: string }) {
  const { data, error } = await s.db.auth.admin.getUserById(s.owner);
  if (error || !data.user?.email) throw Error('Missing admin address');
  const open = share.link.split('?')[0] + '?share=' + share.id;
  await resend('POST', '/emails', { from, to: [data.user.email], subject: 'Time to share: ' + share.title.replace(/\s+/g, ' '), text: 'Your planned share is due.\n\nOpen it here (signed in as the admin):\n' + open + '\n' });
  await s.put('notifications', { message: 'Time to share "' + share.title + '" to your groups.' }, 'share-' + share.id);
}
