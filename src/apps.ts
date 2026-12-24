// Opens a link in its own app on phones. Returns the address to go to, or nothing when the normal link should do its work.
export const appLink = (href: string, app: string, agent: string) => {
  // Browsers inside other apps (Facebook, Instagram, TikTok) often cannot follow an intent address.
  if (!/Android/i.test(agent) || /; wv\)|FBAN|FBAV|FB_IAB|Instagram|musical_ly|BytedanceWebview/i.test(agent)) return '';
  // Without the app the browser opens the website instead.
  return `intent://${href.replace(/^https:\/\//, '')}#Intent;scheme=https;package=${app};S.browser_fallback_url=${encodeURIComponent(href)};end`;
};
export function openInApp(e: { currentTarget: HTMLAnchorElement; preventDefault: () => void }, app: string) {
  const link = e.currentTarget, phone = matchMedia('(hover: none) and (pointer: coarse)').matches;
  if (!phone) return;
  const to = appLink(link.href, app, navigator.userAgent);
  if (to) {
    e.preventDefault();
    location.href = to;
    return;
  }
  // iPhones hand a normal tap to the app by themselves, most surely without a new tab.
  if (/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)) link.target = '_self';
}
