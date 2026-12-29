// What Google, WhatsApp and Facebook read about the main pages before any script runs. vite.config.ts writes one file per page.
// The home page uses the title and description from Settings, Google & SEO, as soon as the site has loaded.
import { stories, storyAt } from './stories.js';
import { everyTopic, topicAt } from './topics.js';
export const address = 'https://theminigiggles.com';
export const socials = ['https://www.facebook.com/theminigiggles', 'https://www.tiktok.com/@minigigglez', 'https://www.instagram.com/minigigglez/'];
type Head = { title: string; about: string; hidden?: boolean };
// Shown until the owner writes others under Settings, Google & SEO. The first ones there are still the old defaults, so those do not count.
const old = 'minigiggles: funny ai kids videos';
export const homeHead = (seo?: { title: string; about: string }): Head =>
  !seo?.title || seo.title.toLowerCase() === old ? heads[''] : { title: seo.title, about: seo.about || heads[''].about };
export const heads: Record<string, Head> = {
  '': { title: 'Funny Videos, AI Comedy & Short Reels | MiniGiggles', about: 'Discover funny videos, hilarious AI comedy, desi humor, trending reels, Urdu and Punjabi comedy, funny shayari and entertaining shorts on MiniGiggles.' },
  videos: { title: 'All Funny Videos and Comedy Shorts | MiniGiggles', about: 'Watch every MiniGiggles video in one place: funny clips, desi comedy, funny dialogues and AI comedy reels in Urdu and Punjabi. Search, sort and play.' },
  topics: { title: 'Comedy Categories: Desi, Family, AI & More | MiniGiggles', about: 'Choose your kind of funny: AI comedy, desi and Punjabi comedy, husband and wife jokes, shayari, school, animals, kids and everyday humor.' },
  stories: { title: 'Funny Short Stories to Read | MiniGiggles', about: 'Short, funny stories about desi family life, each with the MiniGiggles video behind it. Easy English, ready in a few minutes.' },
  gallery: { title: 'Funny Pictures Gallery | MiniGiggles', about: 'Funny pictures from MiniGiggles. Open any picture to see it large and read the joke that goes with it.' },
  about: { title: 'About MiniGiggles: AI Comedy and Funny Shorts', about: 'MiniGiggles makes short AI comedy for everyone: desi humor, relatable moments and funny dialogues. See what we do and where to follow us.' },
  privacy: { title: 'Privacy Policy | MiniGiggles', about: 'What MiniGiggles keeps about visitors, how cookies and Google Analytics are used, and how to have your information deleted.' },
  contact: { title: 'Contact Us | MiniGiggles', about: 'How to reach MiniGiggles by email or on Facebook with a question, an idea for a video, or a problem with the website.' },
  terms: { title: 'Terms of Use | MiniGiggles', about: 'The simple rules for using the MiniGiggles website: watching, sharing, accounts, and how our videos and stories may be used.' },
  account: { title: 'Sign in | MiniGiggles', about: 'Sign in to MiniGiggles to keep the videos you like in one place.', hidden: true },
  register: { title: 'Register | MiniGiggles', about: 'Make a free MiniGiggles account to keep the videos you like in one place.', hidden: true },
  login: { title: 'MiniGiggles Video Manager', about: '', hidden: true }
};
// The second and later pages of a list say their number, so no two pages share a title.
export const pageTitle = (title: string, n: number) => n > 1 ? title.replace(' | ', ` – Page ${n} | `) : title;
const esc = (s: string) => s.replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
// The other main pages tell Google where they are on the site, and the two hubs also what they list.
const crumb: Record<string, string> = { videos: 'Videos', topics: 'Categories', stories: 'Stories', gallery: 'Gallery', about: 'About', contact: 'Contact', terms: 'Terms', privacy: 'Privacy' };
const listed: Record<string, [string, string][]> = {
  topics: everyTopic.map(t => [t.name, '/topic/' + t.slug]),
  stories: stories.map(s => [s.name, '/story/' + s.slug])
};
function schema(page: string, title: string, about: string) {
  if (!crumb[page]) return '';
  const url = address + '/' + page, list = listed[page];
  const graph = [
    { '@type': list ? 'CollectionPage' : 'WebPage', name: title, description: about, url, isPartOf: { '@id': address + '/#website' }, ...(list && { mainEntity: { '@type': 'ItemList', itemListElement: list.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, url: address + path })) } }) },
    { '@type': 'BreadcrumbList', itemListElement: [['Home', address + '/'], [crumb[page], url]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) }
  ];
  return `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })}</script>`;
}
// The topic pages come from server/topics.ts, the stories from server/stories.ts.
export const headOf = (page: string): Head => heads[page] || topicAt(page) || storyAt(page) || heads[''];
export function headTags(page: string) {
  const { title, about, hidden } = headOf(page), url = address + '/' + page;
  const tags = `<title>${esc(title)}</title>${about ? `<meta name="description" content="${esc(about)}">` : ''}`;
  // Google need not list the account pages.
  if (hidden) return tags + '<meta name="robots" content="noindex">';
  const share = Object.entries({ 'og:type': 'website', 'og:site_name': 'MiniGiggles', 'og:title': title, 'og:description': about, 'og:url': url, 'og:image': address + '/share.jpg', 'og:image:width': '1200', 'og:image:height': '630', 'og:image:alt': 'MiniGiggles: Short Videos. Big Laughs.' })
    .map(([name, value]) => `<meta property="${name}" content="${esc(value)}">`).join('');
  const twitter = Object.entries({ card: 'summary_large_image', title, description: about, image: address + '/share.jpg' }).map(([name, value]) => `<meta name="twitter:${name}" content="${esc(value)}">`).join('');
  const site = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebSite', '@id': address + '/#website', name: 'MiniGiggles', description: about, publisher: { '@id': address + '/#organization' }, alternateName: ['Mini Giggles', 'theminigiggles.com'], url: address + '/', inLanguage: ['en', 'ur-Latn'] },
    { '@type': 'Organization', '@id': address + '/#organization', name: 'MiniGiggles', slogan: 'Short Videos. Big Laughs.', description: 'Comedy, humor and entertainment: AI-generated comedy, funny shorts and desi humor for all audiences.', url: address + '/', logo: address + '/icon-512.png', sameAs: socials }
  ] };
  return `${tags}<link rel="canonical" href="${url}">${share}${twitter}${page ? schema(page, title, about) : `<script type="application/ld+json">${JSON.stringify(site)}</script>`}`;
}
