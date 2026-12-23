import { arrival } from './data';
// Google Analytics, on the public site only (src/Site.tsx starts it) and only after the visitor has said yes.
const id = 'G-5FE97B2M3M', key = 'site-cookies';
type Tagged = Window & { dataLayer?: unknown[] } & Record<string, unknown>;
const page = globalThis.window as unknown as Tagged;
export const answer = () => localStorage.getItem(key);
let running = false;
function tag(..._: unknown[]) {
  // Google's script reads the list of arguments itself, not an array made from it.
  // eslint-disable-next-line prefer-rest-params
  (page.dataLayer ||= []).push(arguments);
}
export function start() {
  // Local and preview copies are not counted. A link from a sign-in email holds a secret, which Google must not get.
  if (running || answer() !== 'yes' || location.hostname !== 'theminigiggles.com' || arrival.has('access_token') || new URLSearchParams(location.search).has('code')) return;
  running = true;
  page['ga-disable-' + id] = false;
  tag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
  tag('js', new Date());
  // Children may be watching, so nothing for advertising.
  tag('config', id, { allow_google_signals: false, allow_ad_personalization_signals: false });
  if (document.getElementById('analytics')) return;
  document.head.append(Object.assign(document.createElement('script'), { id: 'analytics', async: true, src: 'https://www.googletagmanager.com/gtag/js?id=' + id }));
}
export function decide(yes: boolean) {
  localStorage.setItem(key, yes ? 'yes' : 'no');
  if (yes) return start();
  running = false;
  page['ga-disable-' + id] = true;
  for (const name of document.cookie.split('; ').map(c => c.split('=')[0]).filter(n => /^_ga/.test(n)))
    for (const domain of ['', '; domain=' + location.hostname, '; domain=.' + location.hostname]) document.cookie = name + '=; path=/; max-age=0' + domain;
}
// Google counts pages, scrolling and links to other sites by itself. This adds what only this site knows.
export function count(event: string, details: Record<string, string>) {
  if (running) tag('event', event, details);
}
