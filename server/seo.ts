// One page per video for Google, plus the sitemap. Everything here is plain text building; api/seo.ts reads the data.
import { headTags, pageTitle, socials } from './heads.js';
import { stories, storyOf, type Story } from './stories.js';
import { everyTopic, topics, topicsOf, type Topic } from './topics.js';
export type Seo = { domain: string; title: string; about: string };
export type Post = { id: string; title: string; description: string; url: string; thumb?: string; published?: string; duration?: number; page?: string };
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
export const cut = (s: string, max: number) => [...s].length > max ? [...s].slice(0, max - 1).join('').trimEnd() + '…' : s;
const number = (id: string) => id.split('_').at(-1)!;
// Titles repeat emojis and a "| Funny AI Kids Video" ending, which only use up room in a search result.
export const clean = (s: string) => s.replace(/\p{Extended_Pictographic}|\ufe0f|\u200d/gu, '').replace(/\s+/g, ' ').trim();
// Facebook's 18 digits start and end the same for every video of the Page. The nine in between are enough for an address.
export const short = (id: string) => number(id).replace(/^\d{3}(\d{9})\d{6}$/, '$1');
// The words come from the Facebook title, so an address stays the same when the website's own title is improved.
export function videoPath(p: { id: string; title: string }) {
  const words = p.title.split('|')[0].normalize('NFKD').toLowerCase().match(/[a-z0-9]+/g) || [];
  let slug = '';
  for (const w of words.slice(0, 5)) {
    if ((slug + w).length > 30) break;
    slug += w + '-';
  }
  return '/video/' + slug + short(p.id);
}
const pathOf = (p: Post) => p.page ?? videoPath(p);
export const coverPath = (id: string) => '/cover/' + number(id) + '.jpg';
export const clipPath = (id: string) => '/clip/' + number(id) + '.mp4';
const iso = (d?: string) => d && !Number.isNaN(Date.parse(d)) ? new Date(d).toISOString() : undefined;
// Lines that only send people elsewhere say nothing about the video.
const promo = /https?:\/\/|theminigiggles\.com|subscribe|link in bio/i;
// Google shows about 60 letters of a title, so the site's name is added only when there is room for it.
export function videoTitle(title: string, name: string) {
  const heading = clean(title).replace(/\s*[|–—-]\s*Mini ?Giggles$/i, '') || 'Video', full = heading + ' | ' + name;
  return [...full].length <= 60 ? full : cut(heading, 65);
}
export function about(p: Post, name: string) {
  let text = clean(p.description.split('\n').filter(line => !promo.test(line)).join('\n').replace(/#[\p{L}\d_]+/gu, ' '));
  // Google shows the title above the description, so the description does not begin by repeating it.
  const heading = clean(p.title);
  if (heading && text.startsWith(heading)) {
    const rest = text.slice(heading.length).replace(/^[\s.!?…:|–—-]+/, '');
    if (rest.length > 40) text = rest;
  }
  text = text.replace(/^description\s*:\s*/i, '');
  const main = text.length > 40 ? text : clean(p.title) + '. A short, funny AI comedy video.', more = ` Short ${topicsOf(p)[0]?.kind || 'comedy'} video on ${name}.`;
  return main.length + more.length <= 155 ? main + more : cut(main, 155);
}
// The same lettering as the logo in src/Site.tsx, and the same font files as src/site.css (in public/fonts, whose addresses never change).
const word = (name: string) => [...name].map((c, i) => `<span style="color:${i < 4 ? '#ffd21a' : '#fff'}">${esc(c)}</span>`).join('');
const face = (file: string, range: string) => `@font-face{font-family:"Baloo 2";font-weight:400 800;font-display:swap;src:url("/fonts/${file}.woff2") format("woff2");unicode-range:${range}}`;
const fonts = face('baloo-2-latin', 'U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+20AC,U+2122,U+2212') + face('baloo-2-latin-ext', 'U+0100-02BA,U+1E00-1E9F,U+20A0-20C4') + '@font-face{font-family:Fredoka;font-weight:700;font-display:swap;src:url("/fonts/fredoka-logo.woff2") format("woff2")}';
const twitter = (title: string, about: string, image: string) => `<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(about)}"><meta name="twitter:image" content="${esc(image)}">`;
// Inside a script tag "<" could end it early.
const json = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c');
// What src/Site.tsx needs to show a video as a card, with addresses that do not expire.
const card = (p: Post) => ({ ...p, thumb: p.thumb && coverPath(p.id), page: pathOf(p) });
// The parts that every page made here shares: the full site's files, and a plain look until those have loaded.
export const plain = `<link rel="preload" href="/fonts/baloo-2-latin.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/fredoka-logo.woff2" as="font" type="font/woff2" crossorigin><style id="plain">${fonts}*{box-sizing:border-box}body{margin:0;background:#bfeaff;color:#2b1055;font:400 18px/1.5 "Baloo 2","Trebuchet MS",system-ui,sans-serif}a{color:inherit}#unfold{position:absolute;opacity:0;pointer-events:none}.burger,.more{display:none}.film{position:relative;max-width:352px;margin:auto}.start{position:absolute;inset:0;margin:auto;display:grid;place-items:center;width:84px;height:84px;border:4px solid #2b1055;border-radius:50%;background:#ffcf1f;pointer-events:none}.start svg{width:36px;height:36px;margin-left:5px}.crumbs{max-width:none;margin:0 0 8px;font-size:15px;font-weight:700;line-height:32px}header{position:relative;height:auto;background:#ffcf1f;border-bottom:4px solid #2b1055;padding:12px 4%;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px 20px;min-height:82px}.name{display:inline-flex;align-items:center;gap:12px;font-size:27px;font-weight:800;line-height:1.5;text-decoration:none}.name img{width:58px;height:58px}.word{white-space:pre;font:700 1.2em/1 Fredoka,"Baloo 2",sans-serif;letter-spacing:.02em;-webkit-text-stroke:8px #1b085f;paint-order:stroke fill;filter:drop-shadow(1.5px 0 0 #fff) drop-shadow(-1.5px 0 0 #fff) drop-shadow(0 1.5px 0 #fff) drop-shadow(0 -1.5px 0 #fff)}nav{display:flex;flex-wrap:wrap;justify-content:center;gap:4px;padding:5px;background:#fff;border:3px solid #2b1055;border-radius:28px}nav a{padding:4px 20px;font-weight:700;text-decoration:none;white-space:nowrap}.hero{background:#ffcf1f;margin-bottom:36px}.wrap{max-width:1200px;margin:auto;padding:36px 4% 28px}.watch{display:grid;grid-template-columns:minmax(0,352px) minmax(0,1fr);gap:44px;align-items:center}.player{display:block;width:100%;max-width:352px;height:auto;max-height:none;aspect-ratio:352/626;margin:auto;object-fit:cover;background:#2b1055;border:0;border-radius:28px;box-shadow:0 0 0 4px #2b1055}h1{font-size:clamp(28px,3.6vw,46px);font-weight:800;line-height:1.15;margin:0 0 12px;padding-bottom:.12em;text-wrap:balance}h2{font-size:44px;font-weight:800;margin:0 0 18px}p{color:inherit;margin:0 0 14px;white-space:pre-line;overflow-wrap:anywhere;max-width:60ch}.button{display:inline-block;margin-top:8px;padding:10px 26px;border:3px solid #2b1055;border-radius:99px;background:#d9361c;color:#fff;font-weight:800;text-decoration:none}.fan{display:flex;align-items:center;justify-content:center;gap:10px;max-width:360px;margin:20px auto 0;background:#1259c3}.fan svg{width:22px;height:22px}ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:24px}li a{text-decoration:none;display:block;line-height:1.3;font-weight:700}li img{display:block;width:100%;aspect-ratio:4/5;object-fit:cover;border:4px solid #2b1055;border-radius:24px;background:#fff;margin-bottom:10px}:focus-visible{outline:3px solid #2b1055;outline-offset:3px}@media(max-width:799px){.watch{grid-template-columns:1fr;gap:24px}header{flex-wrap:nowrap;min-height:0}.name{gap:10px;line-height:1}.name img{width:46px;height:46px}.word{-webkit-text-stroke-width:7px}.burger{margin:0;color:#2b1055;display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:5px 16px;border:3px solid #2b1055;border-radius:99px;background:#fff;font-size:16px;font-weight:800;line-height:1.5}.burger svg{width:18px;height:18px;stroke-width:2.6}#unfold:focus-visible+.burger{outline:3px solid #2b1055;outline-offset:3px}nav{display:none;position:absolute;z-index:5;top:calc(100% + 10px);right:12px;width:min(280px,calc(100% - 24px));flex-direction:column;flex-wrap:nowrap;padding:10px;border-width:4px;border-radius:26px}#unfold:checked~nav{display:flex}nav a,nav .more{display:flex;align-items:center;min-height:48px;padding:4px 18px;font-size:18px}.wrap.watch{padding-top:36px}ul{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}}.chips{display:flex;flex-wrap:wrap;gap:10px;margin:20px 0 0;max-width:none}.chips a{padding:5px 18px;border:3px solid #2b1055;border-radius:99px;background:#fff;font-weight:800;text-decoration:none}@media(max-width:479px){header{padding-inline:12px;column-gap:8px}.name{font-size:22px;gap:8px}}@media(max-width:359px){.name{font-size:20px;gap:6px}.name img{width:38px;height:38px}.word{-webkit-text-stroke-width:6px}}.night{color-scheme:dark}.night body{background:#120926;color:#f1eaff}.night :is(header,.hero){background:#22134a}.night header{border-color:#f1eaff}.night :is(nav,.burger,.chips a){background:#2f1d63;border-color:#f1eaff}.night .burger{color:#f1eaff}</style>`;
const icons = '<link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" type="image/png" sizes="96x96" href="/favicon-96.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png">';
const files = `<script src="/theme.js"></script><link rel="stylesheet" href="/assets/app.css"><script type="module" src="/assets/app.js"></script><script defer src="/snow.js"></script>
${plain}`;
// On a phone the menu opens with a tap here too, before any script has run.
export const top = (name: string) => `<header><a class="name" href="/" aria-label="${esc(name)}"><img alt="" src="/mark.webp"><span class="word" aria-hidden="true">${word(name)}</span></a><input id="unfold" type="checkbox" aria-label="Menu"><label class="burger" for="unfold"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><path d="M4 5h16M4 12h16M4 19h16"/></svg>Menu</label><nav aria-label="Main"><a href="/">Home</a><a href="/videos">Videos</a><a href="/stories">Stories</a><a href="/gallery">Gallery</a><a href="/about">About</a><a href="/account">Sign in</a><a href="/register">Register</a><a class="more" href="https://www.facebook.com/theminigiggles">Follow us</a></nav></header>`;
const chips = (list: Topic[]) => `<p class="chips">${list.map(t => `<a href="/topic/${t.slug}">${esc(t.name)}</a>`).join('')}</p>`;
const cards = (list: Post[]) => `<ul>${list.map(m => `<li><a href="${esc(pathOf(m))}"><img loading="lazy" alt="" src="${coverPath(m.id)}">${esc(cut(clean(m.title), 70))}</a></li>`).join('')}</ul>`;
// The page is complete on its own, for Google and for slow connections. The full site then takes its place (src/main.tsx).
export function videoPage(p: Post, more: Post[], name: string, seo: Seo | null) {
  // Without SEO the page can be looked at, but it tells Google not to list it and names no address of its own.
  const site = seo ? 'https://' + seo.domain : '',
    link = site + pathOf(p),
    heading = clean(p.title) || 'Video',
    text = about(p, name),
    date = iso(p.published);
  const main = topicsOf(p)[0], trail = [['Home', '/'], ['Videos', '/videos'], ...(main ? [[main.name, '/topic/' + main.slug]] : [])];
  const film = {
    '@type': 'VideoObject',
    name: heading,
    description: text,
    thumbnailUrl: [site + coverPath(p.id)],
    uploadDate: date,
    duration: p.duration ? 'PT' + Math.max(1, Math.round(p.duration)) + 'S' : undefined,
    contentUrl: site + clipPath(p.id),
    url: link,
    genre: 'Comedy',
    publisher: { '@type': 'Organization', name, url: site + '/', sameAs: socials }
  };
  const data = { '@context': 'https://schema.org', '@graph': [film, { '@type': 'BreadcrumbList', itemListElement: [...trail, [heading, pathOf(p)]].map(([label, to], i) => ({ '@type': 'ListItem', position: i + 1, name: label, item: site + to })) }] };
  return `<!doctype html><html lang="ur-Latn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(videoTitle(p.title, name))}</title><meta name="description" content="${esc(text)}">${seo ? `<link rel="canonical" href="${esc(link)}"><meta name="robots" content="index,follow,max-image-preview:large,max-video-preview:-1">` : '<meta name="robots" content="noindex">'}
${!seo ? '' : `<meta property="og:type" content="video.other"><meta property="og:site_name" content="${esc(name)}"><meta property="og:title" content="${esc(heading)}"><meta property="og:description" content="${esc(text)}"><meta property="og:url" content="${esc(link)}"><meta property="og:image" content="${esc(site + coverPath(p.id))}">${twitter(heading, text, site + coverPath(p.id))}`}
${icons}${seo ? `<script type="application/ld+json">${json(data)}</script>` : ''}
${files}</head>
<body><div id="root">${top(name)}<main><div class="hero"><div class="wrap watch"><div><div class="film"><video class="player" onclick="this.controls=true;this.play();this.nextElementSibling.remove()" loop playsinline preload="none" poster="${coverPath(p.id)}" src="${clipPath(p.id)}"></video><span class="start" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"><path d="M5 5a2 2 0 0 1 3-1.7l12 7a2 2 0 0 1 0 3.4l-12 7A2 2 0 0 1 5 19z"/></svg></span></div><a class="button fan" href="https://www.facebook.com/theminigiggles" rel="noreferrer"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>Follow us on Facebook</a></div>
<div><p class="crumbs">${trail.map(([label, to]) => `<a href="${to}">${esc(label)}</a>`).join(' › ')}</p><h1 dir="auto">${esc(p.title)}</h1>${date ? `<p><time datetime="${date}">${new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}</time></p>` : ''}<p dir="auto">${esc(p.description)}</p><a class="button" href="${esc(p.url)}" rel="noreferrer">Watch on Facebook</a>${storyOf(p) ? ` <a class="button" href="/story/${storyOf(p)!.slug}">Read the story</a>` : ''}${topicsOf(p).length ? chips(topicsOf(p)) : ''}</div></div></div>
${more.length ? `<div class="wrap"><h2>More funny videos</h2>${cards(more)}</div>` : ''}</main></div>
<script type="application/json" id="watch">${json({ name, video: card(p), more: more.map(card) })}</script></body></html>`;
}
// The home page before its scripts run. vite.config.ts puts it into the built page, src/main.tsx takes it away.
export const homeBody = (name: string, title: string, tagline: string, intro: string, newest: Post[] = []) => `${top(name)}<main><div class="hero"><div class="wrap"><h1>${esc(title)}</h1><p><strong>${esc(tagline)}</strong></p><p>${esc(intro)}</p><a class="button" href="/videos">All videos</a></div></div>
<div class="wrap">${newest.length ? `<h2>Latest Funny Videos</h2>${cards(newest)}` : ''}<h2>Explore Comedy Categories</h2>${chips(everyTopic)}<h2>Funny Stories &#38; Entertainment</h2>${stories.map(s => `<p><a href="/story/${s.slug}"><strong>${esc(s.name)}</strong></a><br>${esc(s.about)}</p>`).join('')}</div></main>`;
// The other main pages before their scripts run: the heading, the text and the links, so that none of them arrives empty.
export const pageBody = (name: string, title: string, text: string[], links = '') => `${top(name)}<main><div class="hero"><div class="wrap"><h1>${esc(title)}</h1>${text.map(p => `<p>${esc(p)}</p>`).join('')}</div></div><div class="wrap">${links}</div></main>`;
export const topicLinks = () => chips(everyTopic);
export const storyLinks = () => stories.map(s => `<p><a href="/story/${s.slug}"><strong>${esc(s.name)}</strong></a><br>${esc(s.about)}</p>`).join('');
// Lists are cut into pages of 24, each with its own address, so every video can be reached by following links.
export const perPage = 24;
const pager = (path: string, n: number, more: boolean) => n === 1 && !more ? '' : `<p class="chips">${n > 1 ? `<a href="${path}${n > 2 ? '/' + (n - 1) : ''}">Newer videos</a>` : ''}${more ? `<a href="${path}/${n + 1}">Older videos</a>` : ''}</p>`;
// /videos and /videos/2 and so on. `list` holds only the videos of this page.
export function videosPage(list: Post[], name: string, n: number, more: boolean, title: string, text: string) {
  const path = '/videos' + (n > 1 ? '/' + n : '');
  const head = headTags('videos').replace(/<title>(.*?)<\/title>/, (_, t) => `<title>${pageTitle(t, n)}</title>`).replaceAll(`theminigiggles.com/videos"`, `theminigiggles.com${path}"`);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${head}
${icons}
${files}</head>
<body><div id="root">${top(name)}<main><div class="hero"><div class="wrap"><h1>${esc(title)}</h1><p>${esc(text)}</p></div></div>
<div class="wrap">${cards(list)}${pager('/videos', n, more)}<h2>Explore Comedy Categories</h2>${chips(everyTopic)}</div></main></div>
<script type="application/json" id="topic">${json({ name, videos: list.map(card) })}</script></body></html>`;
}
// One page per topic: an introduction, its newest videos and links to the other topics. `list` holds all its videos, newest first.
export function topicPage(topic: Topic, list: Post[], name: string, seo: Seo | null, n = 1) {
  const site = seo ? 'https://' + seo.domain : '', base = '/topic/' + topic.slug, path = base + (n > 1 ? '/' + n : ''), link = site + path;
  const first = list.slice((n - 1) * perPage, n * perPage), title = pageTitle(topic.title, n);
  const image = site + (first.find(p => p.thumb) ? coverPath(first.find(p => p.thumb)!.id) : '/share.jpg');
  const data = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'CollectionPage', name: topic.heading, description: topic.about, url: link, mainEntity: { '@type': 'ItemList', numberOfItems: first.length, itemListElement: first.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: site + pathOf(p) })) } },
    { '@type': 'BreadcrumbList', itemListElement: [['Home', '/'], ['Categories', '/topics'], [topic.name, path]].map(([label, to], i) => ({ '@type': 'ListItem', position: i + 1, name: label, item: site + to })) }
  ] };
  // Stories whose video belongs to this category.
  const tales = stories.filter(s => list.some(p => number(p.id) === number(s.video.id)));
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(topic.about)}">${seo ? `<link rel="canonical" href="${esc(link)}"><meta name="robots" content="index,follow,max-image-preview:large"><meta property="og:type" content="website"><meta property="og:site_name" content="${esc(name)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(topic.about)}"><meta property="og:url" content="${esc(link)}"><meta property="og:image" content="${esc(image)}">${twitter(title, topic.about, image)}<script type="application/ld+json">${json(data)}</script>` : '<meta name="robots" content="noindex">'}
${icons}
${files}</head>
<body><div id="root">${top(name)}<main><div class="hero"><div class="wrap"><h1>${esc(topic.heading)}</h1><p>${esc(topic.intro)}</p></div></div>
<div class="wrap">${cards(first)}${pager(base, n, list.length > n * perPage)}</div><div class="wrap"><h2>About these videos</h2><p>${esc(topic.more)}</p>${tales.length ? `<h2>Stories behind these videos</h2>${tales.map(s => `<p><a href="/story/${s.slug}"><strong>${esc(s.name)}</strong></a><br>${esc(s.about)}</p>`).join('')}` : ''}<h2>More comedy categories</h2>${chips(everyTopic.filter(t => t !== topic))}</div></main></div>
<script type="application/json" id="topic">${json({ name, videos: first.map(card) })}</script></body></html>`;
}
// One page per story. The text is complete here, so Google and slow phones get it without any script.
export function storyPage(story: Story, name: string, seo: Seo | null) {
  const site = seo ? 'https://' + seo.domain : '', path = '/story/' + story.slug, link = site + path, image = coverPath(story.video.id);
  const data = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'Article', headline: story.name, description: story.about, image: [site + image], datePublished: story.date, inLanguage: 'en', mainEntityOfPage: link, author: { '@type': 'Organization', name, url: site + '/about' }, publisher: { '@type': 'Organization', name, url: site + '/', logo: site + '/icon-512.png' } },
    { '@type': 'BreadcrumbList', itemListElement: [['Home', '/'], ['Stories', '/stories'], [story.name, path]].map(([label, to], i) => ({ '@type': 'ListItem', position: i + 1, name: label, item: site + to })) }
  ] };
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(story.title)}</title><meta name="description" content="${esc(story.about)}">${seo ? `<link rel="canonical" href="${esc(link)}"><meta name="robots" content="index,follow,max-image-preview:large"><meta property="og:type" content="article"><meta property="og:site_name" content="${esc(name)}"><meta property="og:title" content="${esc(story.name)}"><meta property="og:description" content="${esc(story.about)}"><meta property="og:url" content="${esc(link)}"><meta property="og:image" content="${esc(site + image)}">${twitter(story.name, story.about, site + image)}<script type="application/ld+json">${json(data)}</script>` : '<meta name="robots" content="noindex">'}
${icons}
${files}</head>
<body><div id="root">${top(name)}<main><div class="hero"><div class="wrap"><h1>${esc(story.name)}</h1><p>${esc(story.about)}</p></div></div>
<div class="wrap"><div class="story">${story.text.map(p => `<p>${esc(p)}</p>`).join('')}<h2>Words in this story</h2>${story.words.map(([word, meaning]) => `<p><strong>${esc(word)}:</strong> ${esc(meaning)}</p>`).join('')}</div>
<h2>Watch the cartoon</h2><ul><li><a href="${esc(story.video.page)}"><img loading="lazy" alt="" src="${image}">${esc(clean(story.video.title))}</a></li></ul></div>
<div class="wrap"><h2>More stories</h2><p class="chips">${stories.filter(s => s !== story).map(s => `<a href="/story/${s.slug}">${esc(s.name)}</a>`).join('')}</p></div></main></div>
<script type="application/json" id="topic">${json({ name, videos: [] })}</script></body></html>`;
}
export function sitemap(posts: Post[], seo: Seo, name: string, hot = false) {
  const site = 'https://' + seo.domain;
  const entry = (p: Post) => {
    const date = iso(p.published);
    return `<url><loc>${xml(site + pathOf(p))}</loc><video:video><video:thumbnail_loc>${xml(site + coverPath(p.id))}</video:thumbnail_loc><video:title>${xml(cut(clean(p.title) || 'Video', 100))}</video:title><video:description>${xml(about(p, name))}</video:description><video:content_loc>${xml(site + clipPath(p.id))}</video:content_loc>${p.duration ? `<video:duration>${Math.max(1, Math.round(p.duration))}</video:duration>` : ''}${date ? `<video:publication_date>${date}</video:publication_date>` : ''}</video:video></url>`;
  };
  // A video without a cover would be rejected, so it joins once it has one.
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">${['', 'videos', 'topics', ...(hot ? everyTopic : topics).map(t => 'topic/' + t.slug), 'stories', ...stories.map(s => 'story/' + s.slug), 'gallery', 'about', 'contact', 'terms', 'privacy'].map(p => `<url><loc>${site}/${p}</loc></url>`).join('')}${posts.filter(p => p.thumb).map(entry).join('')}</urlset>`;
}
export const robots = (seo: Seo) => `User-agent: *\nDisallow: /login\n\nSitemap: https://${seo.domain}/sitemap.xml\n`;
