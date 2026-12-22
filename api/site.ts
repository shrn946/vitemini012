import { admin, open, type Req, type Res } from '../server/core.js';

// Public, read-only feed for /site. It returns only fields already visible on the Facebook Page.
export default async function site(_req: Req, res: Res) {
  const reply = (body: unknown, status = 200) => {
    res.writeHead(status, {
      'Content-Type': 'application/json',
      'Cache-Control': status === 200 ? 'public, s-maxage=300, stale-while-revalidate=600' : 'no-store'
    });
    res.end(JSON.stringify(body));
  };
  try {
    const db = admin();
    const { data: connections, error } = await db.from('facebook_connections').select('owner,data').eq('id', 'main').limit(2);
    // With more than one connected account there is no safe way to choose whose videos to publish.
    if (error || connections.length !== 1) return reply({ error: 'Videos are not available yet.' }, 503);
    const { owner, data } = connections[0];
    const connection = open(data.secret);
    const page = connection.pages.find((p: { id: string }) => p.id === connection.selected);
    if (!page) return reply({ error: 'Videos are not available yet.' }, 503);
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
    reply({ name: page.name, videos });
  } catch {
    reply({ error: 'Videos are not available right now.' }, 503);
  }
}
