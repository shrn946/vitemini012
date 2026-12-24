import { admin, graph, store, type Req, type Res } from '../server/core.js';
import { lists } from '../server/cached.js';
import { allPosts, homeOnly, publicPage, seoOf } from '../server/public.js';
import { refresh } from '../server/meta.js';
import { leavePage } from '../server/letter.js';
import { leaving, welcome } from '../server/mail.js';

// Public, read-only feed for /site. It returns only fields already visible on the Facebook Page.
export default async function site(req: Req, res: Res) {
  // The home page's short list is answered from a copy at once, while a new copy is made. The page itself asks again when the copy was old.
  const home = new URL(req.url || '/', 'http://localhost').searchParams.has('home');
  const reply = (body: unknown, status = 200) => {
    res.writeHead(status, {
      'Content-Type': 'application/json',
      'Cache-Control': status === 200 ? 'public, s-maxage=60, stale-while-revalidate=' + (home ? 86400 : 60) : 'no-store'
    });
    res.end(JSON.stringify(body));
  };
  try {
    const db = admin();
    const token = new URL(req.url || '/', 'http://localhost').searchParams.get('leave');
    if (token !== null) {
      const show = (state: Parameters<typeof leavePage>[0], status = 200) => {
        res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(leavePage(state));
      };
      const email = leaving(token);
      if (!email) return show('bad', 400);
      if (req.method !== 'POST') return show('ask');
      // The next email copies this list to Resend first, so a deleted address gets nothing more.
      const gone = await db.from('site_subscribers').delete().eq('email', email);
      return gone.error ? show('bad', 503) : show('done');
    }
    if (req.method === 'POST') {
      const body = (req as Req & { body?: { email?: unknown; website?: unknown } }).body;
      const email = String(body?.email || '').trim().toLowerCase();
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply({ error: 'Enter a valid email address.' }, 400);
      // A filled hidden field means a bot: answer as usual and store nothing.
      if (!body?.website) {
        const saved = await db.from('site_subscribers').upsert({ email }, { onConflict: 'email', ignoreDuplicates: true }).select('email');
        if (saved.error) return reply({ error: 'Sign-up is not available yet.' }, 503);
        // Only a new address gets the welcome email. The address stays on the list if sending fails.
        if (saved.data.length) await welcome(db, email).catch(e => console.error('welcome email', e));
      }
      return reply({ ok: true });
    }
    // With more than one connected account there is no safe way to choose whose videos to publish.
    const site = await publicPage(db);
    if (!site) return reply({ error: 'Videos are not available yet.' }, 503);
    const { owner, connection, page } = site;
    // The website asks for this once per visit, after showing the saved list.
    if (new URL(req.url || '/', 'http://localhost').searchParams.has('refresh')) {
      res.setHeader('Cache-Control', 'no-store');
      const { added } = await refresh(store(owner), Date.now() + 35000);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ added }));
    }
    // Hover preview: the address of one listed video. Meta's addresses expire, so they are fetched on demand.
    const preview = new URL(req.url || '/', 'http://localhost').searchParams.get('preview');
    if (preview !== null) {
      if (!/^\d+_\d+$/.test(preview)) return reply({ error: 'Invalid video.' }, 400);
      const row = await db.from('facebook_posts').select('data').eq('owner', owner).eq('id', preview).maybeSingle();
      const post = row.data?.data;
      if (!post || post.deleted || post.page !== page.id || post.source !== 'Graph' || !/^\d+$/.test(post.video || '')) return reply({ error: 'No preview.' }, 404);
      const video = await graph(post.video, page.access_token, { fields: 'source' });
      return video.source ? reply({ source: video.source }) : reply({ error: 'No preview.' }, 404);
    }
    res.setHeader('Vercel-Cache-Tag', lists);
    const seo = await seoOf(site);
    // With SEO on, the cards lead to each video's own page here, so Google and visitors can find them.
    const all = await allPosts(site), part = home ? homeOnly(all) : { videos: all.videos, pictures: all.pictures, trending: all.trending, popular: all.popular };
    const videos = part.videos.map(v => seo ? v : { ...v, page: undefined });
    // Names and addresses of the connected Pages, for the footer. Tokens never leave the server.
    const pages = connection.pages.map((p: { id: string; name: string }) => ({ name: p.name, url: 'https://www.facebook.com/' + p.id }));
    reply({ name: page.name, pages, ...part, videos, at: Date.now(), ...(seo ? { seo } : {}) });
  } catch {
    reply({ error: 'Videos are not available right now.' }, 503);
  }
}
