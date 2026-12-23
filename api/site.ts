import { admin, graph, reveal, store, type Req, type Res } from '../server/core.js';
import { refresh } from '../server/meta.js';

// Public, read-only feed for /site. It returns only fields already visible on the Facebook Page.
export default async function site(req: Req, res: Res) {
  const reply = (body: unknown, status = 200) => {
    res.writeHead(status, {
      'Content-Type': 'application/json',
      'Cache-Control': status === 200 ? 'public, s-maxage=60, stale-while-revalidate=60' : 'no-store'
    });
    res.end(JSON.stringify(body));
  };
  try {
    const db = admin();
    if (req.method === 'POST') {
      const body = (req as Req & { body?: { email?: unknown; website?: unknown } }).body;
      const email = String(body?.email || '').trim().toLowerCase();
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply({ error: 'Enter a valid email address.' }, 400);
      // A filled hidden field means a bot: answer as usual and store nothing.
      if (!body?.website) {
        const saved = await db.from('site_subscribers').upsert({ email }, { onConflict: 'email', ignoreDuplicates: true });
        if (saved.error) return reply({ error: 'Sign-up is not available yet.' }, 503);
      }
      return reply({ ok: true });
    }
    const { data: connections, error } = await db.from('facebook_connections').select('owner,data').eq('id', 'main').limit(2);
    // With more than one connected account there is no safe way to choose whose videos to publish.
    if (error || connections.length !== 1) return reply({ error: 'Videos are not available yet.' }, 503);
    const { owner, data } = connections[0];
    const connection = reveal(data.secret);
    const page = connection.pages.find((p: { id: string }) => p.id === connection.selected);
    if (!page) return reply({ error: 'Videos are not available yet.' }, 503);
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
    const videos = [];
    for (let from = 0; ; from += 1000) {
      const rows = await db.from('facebook_posts').select('id,data').eq('owner', owner).eq('data->>page', page.id).eq('data->>source', 'Graph').order('id').range(from, from + 999);
      if (rows.error) throw Error('Database read failed');
      for (const { id, data: post } of rows.data) if (!post.deleted && post.url) videos.push({
        id,
        title: post.title || String(post.description || '').split('\n')[0] || 'Video',
        description: post.description || '',
        url: post.url,
        thumb: post.thumb,
        published: post.published,
        duration: post.duration
      });
      if (rows.data.length < 1000) break;
    }
    videos.sort((a, b) => String(b.published).localeCompare(String(a.published)));
    // Names and addresses of the connected Pages, for the footer. Tokens never leave the server.
    const pages = connection.pages.map((p: { id: string; name: string }) => ({ name: p.name, url: 'https://www.facebook.com/' + p.id }));
    reply({ name: page.name, pages, videos });
  } catch {
    reply({ error: 'Videos are not available right now.' }, 503);
  }
}
