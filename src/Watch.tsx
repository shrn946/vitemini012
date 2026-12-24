import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Check, Link2, Play, Share2, VolumeX } from 'lucide-react';
import { address } from '../server/heads';
import { count } from './analytics';
import { hush, soundWanted } from './sound';
import { t } from './words';
// The parts that only a video's own page has: its player, the autoplay switch and the share buttons.
export function useAutoplay() {
  const [on, set] = useState(() => localStorage.getItem('site-autoplay') === 'on');
  return [on, () => {
    localStorage.setItem('site-autoplay', on ? 'off' : 'on');
    set(!on);
  }] as const;
}
type Film = { id: string; title: string; thumb?: string };
// The video's own file in our own player: Facebook's player adds its name bar and "More in Video" at the end, and cannot loop.
export function Player({ video, auto }: { video: Film; auto: boolean }) {
  const film = useRef<HTMLVideoElement>(null);
  const before = useRef(false), counted = useRef(false);
  // Until the first start only the big button shows. A phone would draw a second play button of its own.
  const [playing, run] = useState(false),
    [begun, begin] = useState(false),
    [silent, mute] = useState(false);
  useEffect(() => {
    const element = film.current;
    if (!element) return;
    if (!auto) {
      if (before.current) element.pause();
      return;
    }
    before.current = true;
    let quiet = !soundWanted();
    element.muted = quiet;
    void element.play().catch((e: Error) => {
      // Browsers refuse sound until the visitor has clicked or tapped somewhere. It plays silently until then.
      if (e.name !== 'NotAllowedError') return;
      quiet = element.muted = true;
      void element.play().catch(() => {});
    });
    // The first click or key anywhere brings the sound. After that the visitor decides with the video's own buttons.
    const wake = (e: Event) => {
      if (!quiet) return;
      if (e.target !== element && !soundWanted()) return;
      quiet = false;
      if (e.target !== element) element.muted = false;
    };
    document.addEventListener('click', wake);
    document.addEventListener('keydown', wake);
    return () => {
      document.removeEventListener('click', wake);
      document.removeEventListener('keydown', wake);
    };
  }, [auto]);
  return <div className="site-film">
    <video ref={film} className="site-player" controls={begun} controlsList="nodownload" loop playsInline preload={auto ? 'auto' : 'none'} poster={video.thumb} aria-label={video.title} onClick={() => {
      if (!begun) void film.current?.play().catch(() => {});
    }} onPlay={e => {
      run(true);
      begin(true);
      mute(e.currentTarget.muted);
      hush(true);
      if (counted.current) return;
      counted.current = true;
      count('video_play', { video_title: video.title, started: auto ? 'auto' : 'visitor' });
    }} onPause={() => {
      run(false);
      hush(false);
    }} onVolumeChange={e => mute(e.currentTarget.muted)} src={'/clip/' + video.id.split('_').at(-1) + '.mp4'} />
    {!begun && <button type="button" className="site-start" aria-label={t('playVideo')} onClick={() => void film.current?.play().catch(() => {})}><Play aria-hidden="true" /></button>}
    {playing && silent && <button type="button" className="site-unmute" onClick={() => {
      if (film.current) film.current.muted = false;
    }}><VolumeX aria-hidden="true" />{t('tapSound')}</button>}
  </div>;
}
const letter = <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />;
// Right under the video, where people look when it ends. server/seo.ts has the same button for the first moment of the page.
export function Follow({ to }: { to: string }) {
  return <a className="site-button site-fan" href={to} target="_blank" rel="noreferrer" onClick={() => count('follow_facebook', { item_id: location.pathname })}><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{letter}</svg>{t('followUs')}</a>;
}
export function AutoplaySwitch({ on, flip }: { on: boolean; flip: () => void }) {
  // The words show for a moment after a tap, because a phone has no hover.
  const [told, tell] = useState(0);
  useEffect(() => {
    if (!told) return;
    const timer = setTimeout(() => tell(0), 2200);
    return () => clearTimeout(timer);
  }, [told]);
  return <button type="button" className={'autoplay' + (told ? ' told' : '')} aria-pressed={on} aria-label={t('autoplay')} onClick={() => {
    flip();
    tell(told + 1);
  }}><Play aria-hidden="true" /><b aria-hidden="true">{t('auto')}</b><span aria-hidden="true">{t(on ? 'autoplayOn' : 'autoplayOff')}</span></button>;
}
export function Share({ title }: { title: string }) {
  const [copied, copy] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => copy(false), 2200);
    return () => clearTimeout(timer);
  }, [copied]);
  // Always the live address: other websites cannot open one from localhost.
  const url = address + location.pathname, link = encodeURIComponent(url), text = encodeURIComponent(title);
  const shared = (method: string) => count('share', { method, content_type: 'video', item_id: location.pathname });
  // A small window of its own, as Facebook expects: it can close itself after posting, which a normal tab often cannot.
  // Phones, and browsers that block the window, follow the link as usual.
  const open = (e: MouseEvent<HTMLAnchorElement>, place: string) => {
    shared(place);
    if (e.ctrlKey || e.metaKey || e.shiftKey || !matchMedia('(min-width:800px) and (pointer:fine)').matches) return;
    const left = Math.max(0, screenX + (outerWidth - 680) / 2), top = Math.max(0, screenY + (outerHeight - 720) / 2);
    if (window.open(e.currentTarget.href, 'share', `popup,width=680,height=720,left=${left},top=${top}`)) e.preventDefault();
  };
  const places = [
    { name: 'WhatsApp', kind: 'whatsapp', href: 'https://wa.me/?text=' + text + '%0A' + link, icon: <><path d="M3 21l1.5-4.4A9 9 0 1 1 7.6 19.7z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /><path transform="translate(7.1 6.9) scale(.41)" d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" /></> },
    { name: 'Facebook', kind: 'facebook', href: 'https://www.facebook.com/sharer/sharer.php?u=' + link, icon: letter },
    { name: 'X', kind: 'x', href: 'https://x.com/intent/post?text=' + text + '&url=' + link, icon: <path transform="translate(2.4 2.4) scale(.8)" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /> }
  ];
  return <div className="site-share" role="group" aria-label={t('share')}>
    <strong aria-hidden="true">{t('share')}</strong>
    {places.map(p => <a key={p.kind} className={p.kind} href={p.href} target="_blank" rel="noreferrer" aria-label={t('shareOn', { place: p.name })} title={p.name} onClick={e => open(e, p.name)}><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{p.icon}</svg></a>)}
    <button type="button" aria-label={t('copyLink')} title={t('copyLink')} onClick={() => {
      shared('Copy link');
      void navigator.clipboard.writeText(url).then(() => copy(true), () => prompt(t('copyLink'), url));
    }}>{copied ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />}</button>
    {/* Phones have a list of all their own apps. */}
    {'share' in navigator && <button type="button" aria-label={t('shareMore')} title={t('shareMore')} onClick={() => void navigator.share({ title, url }).then(() => shared('Phone')).catch(() => {})}><Share2 aria-hidden="true" /></button>}
    <small role="status">{copied && t('linkCopied')}</small>
  </div>;
}
