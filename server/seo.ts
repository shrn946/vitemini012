// One page per video for Google, plus the sitemap. Everything here is plain text building; api/seo.ts reads the data.
export type Seo = { domain: string; title: string; about: string };
export type Post = { id: string; title: string; description: string; url: string; thumb?: string; published?: string; duration?: number };
// Accepts "https://www.example.com/" as typed by a person and keeps only the host name.
export function host(value: unknown) {
  const h = String(value || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/[/?#].*$/, '');
  return /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/.test(h) ? h : '';
}
// Off unless it is switched on in Settings and the domain is usable.
export function readSeo(settings: any): Seo | null {
  const domain = host(settings?.domain);
  return settings?.seo === true && domain ? { domain, title: String(settings.siteTitle || ''), about: String(settings.siteAbout || '') } : null;
}
export const toPost = (id: string, p: any): Post => ({
  id,
  title: p.title || String(p.description || '').split('\n')[0] || 'Video',
  description: p.description || '',
  url: p.url,
  thumb: p.thumb,
  published: p.published,
  duration: p.duration
});
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
// Characters XML does not allow at all would make the whole sitemap unreadable.
const xml = (s: unknown) => esc(String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, ''));
const cut = (s: string, max: number) => [...s].length > max ? [...s].slice(0, max - 1).join('').trimEnd() + '…' : s;
const number = (id: string) => id.split('_').at(-1)!;
// Titles repeat emojis and a "| Funny AI Kids Video" ending, which only use up room in a search result.
const clean = (s: string) => s.replace(/\p{Extended_Pictographic}|\ufe0f|\u200d/gu, '').replace(/\s+/g, ' ').trim();
export function videoPath(p: { id: string; title: string }) {
  const slug = p.title.split('|')[0].normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').slice(0, 60).replace(/-+$/, '');
  return '/video/' + (slug ? slug + '-' : '') + number(p.id);
}
export const coverPath = (id: string) => '/cover/' + number(id) + '.jpg';
export const clipPath = (id: string) => '/clip/' + number(id) + '.mp4';
// Facebook's own player, so a play happens at Facebook and not in a copy of the file.
export const playerUrl = (p: Post) => 'https://www.facebook.com/plugins/video.php?' + new URLSearchParams({ href: p.url, show_text: 'false', width: '352', height: '626' });
// Facebook refuses to show a video elsewhere in its first hours. It then answers with a short page without any video in it.
export async function playable(p: Post) {
  try {
    const r = await fetch(playerUrl(p), { signal: AbortSignal.timeout(6000) });
    return r.ok && /playable_url|hd_src|\.mp4|browser_native/i.test(await r.text());
  } catch {
    return false;
  }
}
const iso = (d?: string) => d && !Number.isNaN(Date.parse(d)) ? new Date(d).toISOString() : undefined;
function about(p: Post, name: string) {
  const text = clean(p.description.replace(/#[\p{L}\d_]+/gu, ' '));
  return cut(text.length > 40 ? text : (clean(p.title) + '. A short, funny AI-made cartoon video from ' + name + '.'), 155);
}
// The same lettering as the logo in src/Site.tsx, and the same font files as src/site.css (copied to public/fonts, whose addresses never change).
const colours = ['#ff3b6b', '#ff8a00', '#fff', '#19c37d', '#2f8cff', '#a855f7', '#22d3ee'];
const word = (name: string) => [...name].map((c, i) => `<span style="color:${colours[i % 7]}">${esc(c)}</span>`).join('');
const face = (file: string, range: string) => `@font-face{font-family:"Baloo 2";font-weight:400 800;font-display:swap;src:url("/fonts/${file}.woff2") format("woff2");unicode-range:${range}}`;
const fonts = face('baloo-2-latin', 'U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+20AC,U+2122,U+2212') + face('baloo-2-latin-ext', 'U+0100-02BA,U+1E00-1E9F,U+20A0-20C4');
export function videoPage(p: Post, more: Post[], name: string, seo: Seo | null, embed = false) {
  // Without SEO the page can be looked at, but it tells Google not to list it and names no address of its own.
  const site = seo ? 'https://' + seo.domain : '',
    link = site + videoPath(p),
    heading = clean(p.title) || 'Video',
    text = about(p, name),
    date = iso(p.published);
  const data = {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: heading,
    description: text,
    thumbnailUrl: [site + coverPath(p.id)],
    uploadDate: date,
    duration: p.duration ? 'PT' + Math.max(1, Math.round(p.duration)) + 'S' : undefined,
    // The file itself is for Google, which cannot read Facebook's player.
    contentUrl: site + clipPath(p.id),
    embedUrl: embed ? playerUrl(p) : undefined,
    url: link,
    publisher: { '@type': 'Organization', name, url: site + '/', sameAs: ['https://www.facebook.com/theminigiggles'] }
  };
  return `<!doctype html><html lang="ur-Latn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(cut(heading, 60) + ' | ' + name)}</title><meta name="description" content="${esc(text)}">${seo ? `<link rel="canonical" href="${esc(link)}"><meta name="robots" content="index,follow,max-image-preview:large,max-video-preview:-1">` : '<meta name="robots" content="noindex">'}
${!seo ? '' : `<meta property="og:type" content="video.other"><meta property="og:site_name" content="${esc(name)}"><meta property="og:title" content="${esc(heading)}"><meta property="og:description" content="${esc(text)}"><meta property="og:url" content="${esc(link)}"><meta property="og:image" content="${esc(site + coverPath(p.id))}"><meta name="twitter:card" content="summary_large_image">`}
<link rel="icon" type="image/svg+xml" href="/favicon.svg">${seo ? `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>` : ''}
<link rel="preload" href="/fonts/baloo-2-latin.woff2" as="font" type="font/woff2" crossorigin>
<style>${fonts}*{box-sizing:border-box}body{margin:0;background:#bfeaff;color:#2b1055;font:600 18px/1.5 "Baloo 2","Trebuchet MS",system-ui,sans-serif}a{color:inherit}header{background:#ffcf1f;border-bottom:4px solid #2b1055;padding:14px 4%;display:flex;justify-content:space-between;align-items:center;gap:16px}header a{font-weight:800;text-decoration:none}.name{display:inline-flex;align-items:center;gap:12px;font-size:30px;line-height:1.2}.name img{width:52px;height:52px}.word{white-space:pre;letter-spacing:-.01em;-webkit-text-stroke:5px #2b1055;paint-order:stroke fill;filter:drop-shadow(0 3px 0 #2b105540)}.all{padding:6px 22px;border:3px solid #2b1055;border-radius:99px;background:#fff;white-space:nowrap}h1,h2{font-weight:800}@media(max-width:479px){.name{font-size:24px;gap:8px}.name img{width:42px;height:42px}.all{padding:4px 14px;font-size:16px}}main{max-width:1080px;margin:auto;padding:32px 4%}.watch{display:grid;grid-template-columns:minmax(0,360px) minmax(0,1fr);gap:36px;align-items:start}.player{display:block;width:100%;max-width:360px;height:634px;background:#2b1055 center/cover;border:4px solid #2b1055;border-radius:28px}h1{font-size:clamp(28px,4.4vw,44px);line-height:1.12;margin:0 0 14px;text-wrap:balance}h2{font-size:28px;margin:48px 0 18px}p{margin:0 0 14px;white-space:pre-line;overflow-wrap:anywhere;max-width:65ch}.button{display:inline-block;margin-top:8px;padding:11px 26px;border:3px solid #2b1055;border-radius:99px;background:#d9361c;color:#fff;font-weight:800;text-decoration:none}ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:20px}li a{text-decoration:none;display:block;line-height:1.3;font-size:16px}li img{display:block;width:100%;aspect-ratio:4/5;object-fit:cover;border:3px solid #2b1055;border-radius:20px;background:#fff;margin-bottom:8px}:focus-visible{outline:3px solid #2b1055;outline-offset:3px}@media(max-width:720px){.watch{grid-template-columns:1fr}.player{margin:auto}}</style></head>
<body><header><a class="name" href="/" aria-label="${esc(name)}"><img alt="" src="/favicon.svg"><span class="word" aria-hidden="true">${word(name)}</span></a><a class="all" href="/#videos">All videos</a></header><main><article class="watch">${embed ? `<iframe class="player" title="${esc(heading)}" src="${esc(playerUrl(p))}" style="background-image:url(${coverPath(p.id)})" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" allowfullscreen></iframe>` : `<video class="player" controls playsinline preload="none" poster="${coverPath(p.id)}" src="${clipPath(p.id)}"></video>`}
<div><h1 dir="auto">${esc(p.title)}</h1>${date ? `<p><time datetime="${date}">${new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}</time></p>` : ''}<p dir="auto">${esc(p.description)}</p><a class="button" href="${esc(p.url)}" rel="noreferrer">Watch on Facebook</a></div></article>
${more.length ? `<h2>More giggles</h2><ul>${more.map(m => `<li><a href="${esc(videoPath(m))}"><img loading="lazy" alt="" src="${coverPath(m.id)}">${esc(cut(clean(m.title), 70))}</a></li>`).join('')}</ul>` : ''}</main></body></html>`;
}
export function sitemap(posts: Post[], seo: Seo, name: string) {
  const site = 'https://' + seo.domain;
  const entry = (p: Post) => {
    const date = iso(p.published);
    return `<url><loc>${xml(site + videoPath(p))}</loc><video:video><video:thumbnail_loc>${xml(site + coverPath(p.id))}</video:thumbnail_loc><video:title>${xml(cut(clean(p.title) || 'Video', 100))}</video:title><video:description>${xml(about(p, name))}</video:description><video:content_loc>${xml(site + clipPath(p.id))}</video:content_loc>${p.duration ? `<video:duration>${Math.max(1, Math.round(p.duration))}</video:duration>` : ''}${date ? `<video:publication_date>${date}</video:publication_date>` : ''}</video:video></url>`;
  };
  // A video without a cover would be rejected, so it joins once it has one.
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1"><url><loc>${site}/</loc></url>${posts.filter(p => p.thumb).map(entry).join('')}</urlset>`;
}
export const robots = (seo: Seo) => `User-agent: *\nDisallow: /login\n\nSitemap: https://${seo.domain}/sitemap.xml\n`;
