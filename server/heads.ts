// What Google, WhatsApp and Facebook read about the main pages before any script runs. vite.config.ts writes one file per page.
// The home page uses the title and description from Settings, Google & SEO, as soon as the site has loaded.
import { storyAt } from './stories.js';
import { topicAt } from './topics.js';
export const address = 'https://theminigiggles.com';
type Head = { title: string; about: string; hidden?: boolean };
export const heads: Record<string, Head> = {
  '': { title: 'MiniGiggles: Funny AI Kids Videos', about: 'Short, funny AI-made cartoon videos for the whole family. New giggles every day.' },
  videos: { title: 'All Funny Urdu Cartoon Videos | MiniGiggles', about: 'Watch every MiniGiggles video in one place: short, funny AI-made cartoons with Urdu jokes, cute kids and family moments. Search, sort and play.' },
  topics: { title: 'Funny Cartoon Videos by Topic | MiniGiggles', about: 'Pick a topic and start laughing: food, school, family, doctor, animals, shayari and more. Short AI-made cartoon videos in Urdu and Punjabi.' },
  stories: { title: 'Funny Short Stories for the Family | MiniGiggles', about: 'Short, funny stories about desi family life, each one with the MiniGiggles cartoon behind it. Easy English, good for reading aloud.' },
  gallery: { title: 'Funny Cartoon Pictures Gallery | MiniGiggles', about: 'Cute and funny cartoon pictures from MiniGiggles. Open any picture to see it large and read the story that goes with it.' },
  about: { title: 'About MiniGiggles: Funny AI-Made Cartoons', about: 'MiniGiggles makes short, funny AI-made cartoon videos for the whole family. See what you will find here and where to follow us.' },
  privacy: { title: 'Privacy Policy | MiniGiggles', about: 'What MiniGiggles keeps about visitors, how cookies and Google Analytics are used, and how to have your information deleted.' },
  contact: { title: 'Contact Us | MiniGiggles', about: 'How to reach MiniGiggles by email or on Facebook with a question, an idea for a video, or a problem with the website.' },
  terms: { title: 'Terms of Use | MiniGiggles', about: 'The simple rules for using the MiniGiggles website: watching, sharing, accounts, and how our videos and stories may be used.' },
  account: { title: 'Sign in | MiniGiggles', about: 'Sign in to MiniGiggles to keep the videos you like in one place.', hidden: true },
  register: { title: 'Register | MiniGiggles', about: 'Make a free MiniGiggles account to keep the videos you like in one place.', hidden: true },
  login: { title: 'MiniGiggles Video Manager', about: '', hidden: true }
};
const esc = (s: string) => s.replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
// The topic pages come from server/topics.ts, the stories from server/stories.ts.
export const headOf = (page: string): Head => heads[page] || topicAt(page) || storyAt(page) || heads[''];
export function headTags(page: string) {
  const { title, about, hidden } = headOf(page), url = address + '/' + page;
  const tags = `<title>${esc(title)}</title>${about ? `<meta name="description" content="${esc(about)}">` : ''}`;
  // Google need not list the account pages.
  if (hidden) return tags + '<meta name="robots" content="noindex">';
  const share = Object.entries({ 'og:type': 'website', 'og:site_name': 'MiniGiggles', 'og:title': title, 'og:description': about, 'og:url': url, 'og:image': address + '/share.jpg', 'og:image:width': '1200', 'og:image:height': '630', 'og:image:alt': 'MiniGiggles cartoon characters' })
    .map(([name, value]) => `<meta property="${name}" content="${esc(value)}">`).join('');
  const site = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebSite', name: 'MiniGiggles', url: address + '/' },
    { '@type': 'Organization', name: 'MiniGiggles', url: address + '/', logo: address + '/favicon.svg', sameAs: ['https://www.facebook.com/theminigiggles', 'https://www.tiktok.com/@minigigglez', 'https://www.instagram.com/minigigglez/'] }
  ] };
  return `${tags}<link rel="canonical" href="${url}">${share}<meta name="twitter:card" content="summary_large_image">${page ? '' : `<script type="application/ld+json">${JSON.stringify(site)}</script>`}`;
}
