import { openInApp } from './apps';
import { lazy, Suspense, useEffect, useRef, useState, createContext, useContext } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { A11y, EffectCoverflow, Keyboard, Navigation } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/effect-coverflow';
import { Laugh, ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, Eye, Forward, Heart, History, Hourglass, Menu, Moon, Play, RotateCcw, Search, Shuffle, Sparkles, Sun, Volume2, VolumeX, X, Zap } from 'lucide-react';
import './site.css';
import { SignIn } from './Account';
import { AccountHeader, Dashboard } from './AccountPage';
import { point, show as begin, silence, useSound } from './sound';
import Subscribe from './Subscribe';
import { Follow, AutoplaySwitch, Player, Share, useAutoplay } from './Watch';
import { answer, decide, start } from './analytics';
import Cookies from './Cookies';
import Privacy, { updated } from './Privacy';
import { related } from './related';
import { address, headOf, homeHead, pageTitle } from '../server/heads';
import { inTopic, topicAt, topicsOf, trending } from '../server/topics';
import { minutes, stories, storyAt, storyOf } from '../server/stories';
import { StoryGrid, StoryText } from './Stories';
import Title from './Title';
import Picks from './Picks';
import { useLiveVisitors } from './presence';
import { Contact, Terms, termsDate } from './Legal';
import { Crumbs, TopicEnd, TopicGrid, TopicLinks, VideoTopics } from './Topics';
import Gallery, { type Picture } from './Gallery';
import { useLikes, useVisitor, Visitor } from './likes';
import { arrival, call, db } from './data';
import { t, type Key } from './words';
import type { Shareable } from './SharePanel';

// Downloaded only when the admin opens it.
const SharePanel = lazy(() => import('./SharePanel'));
// Opens the share window. Nothing here until the visitor is known to be the admin.
const ShareTo = createContext<((video?: Shareable) => void) | null>(null);

gsap.registerPlugin(ScrollTrigger);

type Video = { id: string; title: string; description: string; url: string; thumb?: string; published?: string; duration?: number; page?: string };
type Feed = { seo?: { domain: string; title: string; about: string }; name: string; pages?: { name: string; url: string }[]; videos: Video[]; pictures?: Picture[]; trending?: string[]; popular?: string[]; classics?: string[]; total?: number; at?: number };
// The home page starts with a short list. Everything else needs the whole one.
const short = (f: Feed) => (f.total || 0) > f.videos.length;
const pages: [string, Key][] = [['', 'home'], ['videos', 'videos'], ['stories', 'stories'], ['gallery', 'gallery'], ['about', 'about']];
const views = ['videos', 'topics', 'stories', 'gallery', 'about', 'contact', 'terms', 'account', 'register', 'privacy'];
// On /video/… the server puts the video and its neighbours into the page.
type Watch = { name: string; video: Video; more: Video[] };
const watch: Watch | null = JSON.parse(document.getElementById('watch')?.textContent || 'null');
// On /topic/… it puts the newest videos of the topic there, to show until the whole list has arrived.
const preset: { name: string; videos: Video[] } | null = JSON.parse(document.getElementById('topic')?.textContent || 'null');
const presetView = location.pathname.replace(/^\/|\/$/g, '');
// Links from before the pages had their own addresses, such as /#videos.
const old = () => {
  const id = location.hash.slice(1).replace('pictures', 'gallery');
  if (!watch && views.includes(id)) history.replaceState(null, '', '/' + id);
};
old();
const viewAt = (path: string) => path.replace(/^\/|\/$/g, '');
// /videos/2 and /topic/food/3 are later pages of a list: the same view, starting further down.
const baseOf = (view: string) => view.replace(/\/\d+$/, '');
const numberOf = (view: string) => Number(view.match(/\/(\d+)$/)?.[1] || 1);
const listPath = (path: string) => /^(videos|topic\/[a-z-]+)\/\d+$/.test(viewAt(path)) && (baseOf(viewAt(path)) === 'videos' || !!topicAt(baseOf(viewAt(path))));
const known = (path: string) => views.includes(viewAt(path)) || !!topicAt(path) || !!storyAt(path) || listPath(path);
const section = () => watch ? 'watch' : known(location.pathname) ? viewAt(location.pathname) : '';
const verifying = arrival.get('type') === 'signup';
const staleLink = arrival.has('error_description');
const jumpTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });

const facebook = 'https://www.facebook.com/theminigiggles';

const day = (value: string) => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const filters = [
  { id: 'newest', Icon: Sparkles },
  // Only on the Videos page: the most watched, by Facebook's views.
  { id: 'viewed', Icon: Eye },
  { id: 'longest', Icon: Hourglass },
  { id: 'shortest', Icon: Zap },
  { id: 'oldest', Icon: History },
  { id: 'surprise', Icon: Shuffle }
] as const;

// The feed arrives newest first; videos with no length go last when sorting by length.
function arrange(videos: Video[], filter: string) {
  if (filter === 'oldest') return [...videos].reverse();
  if (filter === 'longest') return [...videos].sort((a, b) => (b.duration || 0) - (a.duration || 0));
  if (filter === 'shortest') return [...videos].sort((a, b) => (a.duration || Infinity) - (b.duration || Infinity));
  return videos;
}

function shuffled(videos: Video[]) {
  const copy = [...videos];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Every visit deals the older half of the videos in a new order, with the ones shown on recent visits last.
// The order stays the same until the page is opened again, so nothing changes while someone is watching.
let deal: string[] = [];
const recent = (): string[] => JSON.parse(localStorage.getItem('site-old-seen') || '[]');
// When the whole list arrives later, its videos are added at the end.
function oldDeck(pool: Video[]) {
  const dealt = new Set(deal), left = pool.filter(v => !dealt.has(v.id));
  if (left.length) {
    const before = new Set(recent());
    const ids = shuffled(left).map(v => v.id);
    deal = [...deal, ...ids.filter(id => !before.has(id)), ...ids.filter(id => before.has(id))];
  }
  const byId = new Map(pool.map(v => [v.id, v]));
  return deal.flatMap(id => byId.get(id) || []);
}
// Remembers at most half of them, so there is always something unseen left to show.
function remember(videos: Video[], total: number) {
  const ids = videos.map(v => v.id);
  localStorage.setItem('site-old-seen', JSON.stringify([...recent().filter(id => !ids.includes(id)), ...ids].slice(-Math.floor(total / 2))));
}

const previews = new Map<string, Promise<string>>();
function previewOf(id: string) {
  if (!previews.has(id)) previews.set(id, fetch('/api/site?preview=' + encodeURIComponent(id)).then(async r => r.ok ? String((await r.json()).source || '') : '').catch(() => ''));
  return previews.get(id)!;
}

function SoundToggle() {
  const [on, flip] = useSound();
  const label = t(on ? 'soundOn' : 'soundOff');
  return <button type="button" className="sound" aria-pressed={on} aria-label={label} onClick={flip}>{on ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}<span aria-hidden="true">{label}</span></button>;
}

// Appears once the page has been scrolled, above the other floating buttons.
function ToTop() {
  const [shown, show] = useState(false);
  useEffect(() => {
    const check = () => show(scrollY > 500);
    check();
    addEventListener('scroll', check, { passive: true });
    return () => removeEventListener('scroll', check);
  }, []);
  return <button type="button" className={'to-top' + (shown ? ' shown' : '')} aria-label={t('toTop')} tabIndex={shown ? 0 : -1} aria-hidden={!shown} onClick={() => scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>
    <ArrowUp aria-hidden="true" /><span aria-hidden="true">{t('toTop')}</span>
  </button>;
}

// Resting a mouse on a thumbnail plays the first few seconds. Touch screens keep the still image.
// With `auto` the preview starts by itself, without sound.
function Shot({ video, eager, auto }: { video?: Video; eager?: boolean; auto?: boolean }) {
  const [broken, fail] = useState(false);
  const [drawn, draw] = useState(false);
  const [clip, play] = useState('');
  // The thumbnail stays on top until the clip has a picture to show, so there is never a blank box.
  const [playing, showing] = useState(false);
  const [loading, wait] = useState(false);
  const hover = useRef<{ timer?: number; over: boolean }>({ over: false });
  const stop = () => {
    hover.current.over = false;
    clearTimeout(hover.current.timer);
    play('');
    showing(false);
    wait(false);
  };
  useEffect(() => () => clearTimeout(hover.current.timer), []);
  const film = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const element = film.current;
    if (!element) return;
    begin(element, hover.current.over);
    return () => silence(element);
  }, [clip]);
  const id = video?.id;
  // Facebook makes the cover of a new video a little later. Until then a frame of the video itself is shown.
  const [still, freeze] = useState('');
  const bare = !!video && !video.thumb;
  useEffect(() => {
    if (!bare || !id) return;
    let current = true;
    void previewOf(id).then(source => current && freeze(source));
    return () => {
      current = false;
      freeze('');
    };
  }, [bare, id]);
  useEffect(() => {
    if (!auto || !id || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let current = true;
    wait(true);
    void previewOf(id).then(source => {
      if (!current) return;
      if (source) play(source);
      else wait(false);
    });
    return () => {
      current = false;
      play('');
      showing(false);
      wait(false);
    };
  }, [auto, id]);
  return <span className={'site-shot' + (loading ? ' loading' : '')} onPointerEnter={e => {
    if (!video || e.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    hover.current.over = true;
    const running = film.current;
    if (running) {
      point(running, true);
      return;
    }
    // A very short pause, so sweeping across the grid does not request every video.
    hover.current.timer = window.setTimeout(async () => {
      wait(true);
      const source = await previewOf(video.id);
      if (!hover.current.over) return;
      if (source) play(source);
      else wait(false);
    }, 90);
  }} onPointerLeave={() => {
    if (!auto) return stop();
    hover.current.over = false;
    clearTimeout(hover.current.timer);
    if (film.current) point(film.current, false);
  }}>
    {video?.thumb && !broken && <img src={video.thumb} alt="" className={eager && !drawn ? 'waiting' : ''} loading={eager ? 'eager' : 'lazy'} onLoad={() => draw(true)} onError={() => fail(true)} />}
    {/* No cover, or one that no longer opens: a smile instead of an empty box. */}
    {video && (!video.thumb || broken) && <Laugh className="site-coverless" aria-hidden="true" />}
    {still && <video className="still" src={still + '#t=1'} muted playsInline preload="metadata" aria-hidden="true" />}
    {eager && !drawn && !broken && (!video || video.thumb) && <span className="site-loader" aria-hidden="true" />}
    {clip && <video className={playing ? 'ready' : ''} src={clip} ref={film} playsInline preload="auto" onPlaying={() => {
      showing(true);
      wait(false);
    }} onError={stop} onTimeUpdate={e => {
      if (e.currentTarget.currentTime > 6) e.currentTarget.currentTime = 0;
    }} onEnded={e => void e.currentTarget.play()} />}
    <span className="site-play" aria-hidden="true"><Play /></span>
  </span>;
}

// How often each video was watched, filled only for a signed-in admin.
const ViewCounts = createContext<Record<string, number>>({});
const noCounts: Record<string, number> = {};
// The counts, or nothing at all while the visitor is not known to be the admin.
function useViewCounts(user?: string) {
  const [views, keep] = useState<Record<string, number>>();
  useEffect(() => {
    let current = true;
    keep(undefined);
    // The server refuses anyone who is not the admin, and then nothing is shown.
    if (user) void call('views').then(r => current && keep(r.views), () => {});
    return () => {
      current = false;
    };
  }, [user]);
  return views;
}
function Views({ id }: { id: string }) {
  const count = useContext(ViewCounts)[id];
  if (count === undefined) return null;
  return <span className="site-views" title={t('adminOnly')}><Eye aria-hidden="true" />{t('viewCount', { count: count.toLocaleString('en-GB') })}</span>;
}

function Card({ video, auto }: { video: Video; auto?: boolean }) {
  const { liked, toggle } = useLikes();
  const share = useContext(ShareTo);
  const on = liked.includes(video.id);
  return <div className="site-item">
    <button type="button" className="site-like" aria-pressed={on} aria-label={t(on ? 'unlike' : 'like') + ' ' + video.title} onClick={e => {
      e.stopPropagation();
      void toggle(video.id);
    }}><Heart aria-hidden="true" /></button>
    {share && <button type="button" className="site-to-groups" title="Share to groups" aria-label={'Share to groups: ' + video.title} onClick={e => {
      e.stopPropagation();
      share(video);
    }}><Forward aria-hidden="true" /></button>}
    <a className="site-card" href={video.page || video.url} {...(video.page ? {} : { target: '_blank', rel: 'noreferrer' })}>
    <Shot video={video} auto={auto} />
    <strong dir="auto">{video.title}</strong>
    <small>{video.published && day(video.published)}{video.duration ? ' · ' + Math.round(video.duration) + 's' : ''}<Views id={video.id} /></small>
    </a>
  </div>;
}

// Words bounce in one at a time; a squiggle then draws itself under the second line.
function Headline({ first, second }: { first: string; second: string }) {
  let n = 0;
  const words = (line: string) => line.split(' ').flatMap(word => [<span key={n} className="site-pop-word" style={{ animationDelay: 120 + n++ * 110 + 'ms' }}><span>{word}</span></span>, ' ']);
  return <h1 className="site-headline">
    {words(first)}<br />
    <span className="site-scribble">{words(second)}<svg viewBox="0 0 300 20" preserveAspectRatio="none" aria-hidden="true"><path pathLength={1} d="M4 13q18-12 37 0t37 0 37 0 37 0 37 0 37 0 37 0 33-2" /></svg></span>
  </h1>;
}
// The four newest videos, held like a hand of cards. Without them, four empty cards keep the place.
function Hand({ videos }: { videos: Video[] }) {
  return <ul className="site-hand" aria-label={t('fresh')}>
    {[0, 1, 2, 3].map(i => {
      const v = videos[i];
      return <li key={i}>
        {v && i === 0 && <span className="site-new">{t('latestVideo')}</span>}
        {v ? <a href={v.page || v.url} aria-label={v.title}><Shot video={v} eager /></a> : <span className="site-shot" />}
      </li>;
    })}
  </ul>;
}

// Shows 16 of the pool; each reset steps on to the next 16 and wraps round at the end.
function Carousel({ pool, need }: { pool: Video[]; need: () => void }) {
  const [start, jump] = useState(0);
  const videos = pool.slice(start, start + 16);
  const total = pool.length;
  const showing = videos.map(v => v.id).join();
  useEffect(() => {
    if (total >= 32) remember(videos, total);
  }, [showing, total]);
  // Only fetch and play while the carousel is actually on screen.
  const box = useRef<HTMLDivElement>(null);
  const [onScreen, seen] = useState(false);
  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => seen(entry.isIntersecting), { threshold: .4 });
    if (box.current) watcher.observe(box.current);
    return () => watcher.disconnect();
  }, []);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  return <div className="site-old" id="old" ref={box}>
    <div className="site-old-head">
      <h2>{t('oldVibes')}</h2>
      <p>{t('oldText')}</p>
    </div>
    <Swiper
      key={start}
      modules={[A11y, EffectCoverflow, Keyboard, Navigation]}
      effect="coverflow"
      coverflowEffect={{ rotate: still ? 0 : 32, stretch: -6, depth: 140, modifier: 1, slideShadows: false }}
      slidesPerView="auto"
      centeredSlides
      initialSlide={Math.min(2, videos.length - 1)}
      grabCursor
      slideToClickedSlide
      speed={still ? 0 : 450}
      keyboard={{ enabled: true, onlyInViewport: true }}
      a11y={{ prevSlideMessage: t('previous'), nextSlideMessage: t('next') }}
      navigation={{ prevEl: '.site-old-prev', nextEl: '.site-old-next' }}
    >
      {videos.map(v => <SwiperSlide key={v.id}>{({ isActive }) => <Card video={v} auto={isActive && onScreen} />}</SwiperSlide>)}
    </Swiper>
    <div className="site-arrows">
      <button className="site-button site-old-prev" aria-label={t('previous')}><ArrowLeft /></button>
      <button className="site-button site-old-next" aria-label={t('next')}><ArrowRight /></button>
    </div>
    {pool.length > 16 && <button type="button" className="site-button site-reset" onClick={() => {
      need();
      jump(start + 16 < pool.length ? start + 16 : 0);
    }}><RotateCcw key={start} aria-hidden="true" />{t('reset')}</button>}
  </div>;
}

// The desi shelf. Twelve at a time fills whole pages of three, two or one; Reset steps on to the next twelve.
const shelfSet = 12;
function Shelf({ pool, need }: { pool: Video[]; need: () => void }) {
  const [start, jump] = useState(0);
  const videos = pool.slice(start, start + shelfSet);
  const row = useRef<HTMLDivElement>(null);
  const move = (direction: number) => {
    const element = row.current;
    if (!element) return;
    // Move by a whole page of cards, so none is left half showing.
    const style = getComputedStyle(element);
    const page = element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) + parseFloat(style.columnGap);
    element.scrollBy({ left: direction * page, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  return <div className="site-girls" id="desi">
    <div className="site-hearts" aria-hidden="true">{[1, 2, 3, 4, 5, 6].map(i => <Heart key={i} />)}</div>
    <div className="site-wrap">
      <h2>{t('desiShelf')}</h2>
      <p>{t('desiShelfText')}</p>
      <div className="site-arches" key={start} ref={row}>{videos.map(v => <Card key={v.id} video={v} />)}</div>
      <div className="site-arrows site-nudge">
        <button type="button" className="site-button" aria-label={t('previous')} onClick={() => move(-1)}><ArrowLeft /></button>
        <button type="button" className="site-button" aria-label={t('next')} onClick={() => move(1)}><ArrowRight /></button>
      </div>
      {pool.length > shelfSet && <button type="button" className="site-button site-reset" onClick={() => {
        need();
        jump(start + shelfSet < pool.length ? start + shelfSet : 0);
      }}><RotateCcw key={start} aria-hidden="true" />{t('reset')}</button>}
    </div>
  </div>;
}

// A laughing speech bubble and a name whose letters bounce in one by one.
// Day or night for the whole public site. public/theme.js puts the saved choice on before the page is drawn.
function NightSwitch() {
  const [night, set] = useState(() => document.documentElement.classList.contains('night'));
  const flip = () => {
    document.documentElement.classList.toggle('night', !night);
    try { localStorage.setItem('night', night ? '0' : '1'); } catch { /* storage is blocked: the choice lasts until the page is left */ }
    set(!night);
  };
  return <button type="button" role="switch" className="site-night" aria-checked={night} aria-label={t('nightMode')} title={t('nightMode')} onClick={flip}><Sun aria-hidden="true" /><Moon aria-hidden="true" /></button>;
}
function Logo({ name }: { name: string }) {
  return <a className="site-name" href="/" dir="ltr" aria-label={name}>
    <img className="site-mark" src="/mark.webp" width="144" height="144" alt="" />
    <span className="site-word" aria-hidden="true">{[...name].map((letter, i) => <span key={i} className={i < 4 ? 'first' : undefined} style={{ animationDelay: 220 + i * 55 + 'ms' }}>{letter === ' ' ? '\u00a0' : letter}</span>)}</span>
  </a>;
}

// Decorative depth for the yellow hero: far bubbles, then shapes, drifting at different speeds.
function Layers() {
  return <div className="site-layers" aria-hidden="true">
    {[1, 2, 3].map(i => <span key={i} className={'site-bubble b' + i} />)}
    {[1, 2, 3, 4].map(i => <svg key={i} className={'site-star s' + i} viewBox="0 0 40 40"><path d="M20 2l5 12 13 1-10 9 3 13-11-7-11 7 3-13L2 15l13-1z" /></svg>)}
  </div>;
}

function Hero({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <>
    <div className="site-hero">
      <Layers />
      <div className={'site-wrap site-rise ' + className}>{children}</div>
    </div>
    <div className="site-waves" aria-hidden="true">
      {['back', 'front'].map(layer => <svg key={layer} className={layer} viewBox="0 0 2400 48" preserveAspectRatio="none"><path d="M0 0H2400V24Q2250 54 2100 24T1800 24T1500 24T1200 24T900 24T600 24T300 24T0 24Z" /></svg>)}
    </div>
  </>;
}

function SortBar({ now, pick, viewed }: { now: string; pick: (id: string) => void; viewed?: boolean }) {
  return <div className="site-filters" role="group" aria-label={t('sort')}>
    {filters.filter(f => viewed || f.id !== 'viewed').map(({ id, Icon }) => <button key={id} type="button" className={'site-button ' + id} aria-pressed={now === id} onClick={() => pick(id)}><Icon aria-hidden="true" />{t(id)}</button>)}
  </div>;
}

// "Show more" is a real link to the next page, so Google can follow it. A plain click shows the videos right here.
function More({ href, show }: { href: string; show: () => void }) {
  return <a className="site-button" href={href} onClick={e => {
    if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    show();
  }}>{t('showMore')}</a>;
}
const Newer = ({ base, n }: { base: string; n: number }) => n > 1 ? <a className="site-button" href={'/' + base + (n > 2 ? '/' + (n - 1) : '')}>{t('newerVideos')}</a> : null;

// The videos of one topic, with their own sorting. `page` is where the list starts.
function TopicVideos({ videos, ranked, base, page }: { videos: Video[]; ranked: boolean; base: string; page: number }) {
  const [sort, order] = useState({ filter: 'newest', turn: 0, mix: [] as Video[] });
  const [limit, more] = useState(24);
  const sorted = sort.filter === 'surprise' ? sort.mix : arrange(videos, sort.filter);
  const from = sort.filter === 'newest' ? (page - 1) * 24 : 0;
  return <>
    {/* Trending has its own order: the views. */}
    {!ranked && <SortBar now={sort.filter} pick={id => {
      order({ filter: id, turn: sort.turn + 1, mix: id === 'surprise' ? shuffled(videos) : [] });
      more(24);
    }} />}
    <div className="site-grid site-pop-in" key={sort.filter + sort.turn}>{sorted.slice(from, from + limit).map(v => <Card key={v.id} video={v} />)}</div>
    <div className="site-actions">
      <Newer base={base} n={sort.filter === 'newest' ? page : 1} />
      {sorted.length > from + limit && <More href={'/' + base + '/' + ((from + limit) / 24 + 1)} show={() => more(limit + 24)} />}
    </div>
  </>;
}

// Stays the same while the page is open, so nothing moves when the list is refreshed.
let mix: string[] = [];
export default function Site() {
  const [view, show] = useState(section);
  const [got, load] = useState<Feed>();
  // A short list never replaces the whole one.
  const take = (next: Feed) => load(now => now && !short(now) && short(next) ? now : next);
  const whole = !!got && !short(got);
  const feed = !view || whole ? got : undefined;
  const asked = useRef<Promise<Feed | undefined>>(undefined);
  const all = () => {
    if (whole) return Promise.resolve(got);
    warn('');
    return asked.current ||= fetch('/api/site').then(async r => {
      const body = await r.json();
      if (!r.ok) throw Error(body.error);
      take(body);
      return body as Feed;
    }).catch(() => {
      asked.current = undefined;
      warn('unavailable');
      return undefined;
    });
  };
  const waiting = !!got && !!view && !whole;
  useEffect(() => {
    if (waiting) void all();
  }, [waiting, view]);
  const [error, warn] = useState('');
  const [query, search] = useState('');
  const [auto, flip] = useAutoplay();
  const [asking, ask] = useState(() => !answer());
  useEffect(start, []);
  const [limit, more] = useState(watch ? 8 : 24);
  const [sort, order] = useState({ filter: 'newest', turn: 0, mix: [] as Video[] });
  useEffect(() => {
    const change = () => {
      old();
      show(section());
    };
    // A link to another page of the site swaps the page without loading everything again.
    const click = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.('a');
      if (watch || e.defaultPrevented || !link || link.target || link.origin !== location.origin || link.hash || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      if (link.pathname !== '/' && !known(link.pathname)) return;
      e.preventDefault();
      if (link.pathname !== location.pathname) history.pushState(null, '', link.pathname);
      show(section());
      more(24);
      scrollTo(0, 0);
    };
    let gone = false;
    addEventListener('popstate', change);
    document.addEventListener('click', click);
    const home = !section();
    const again = (query = '') => fetch('/api/site' + (home && !asked.current ? '?home' : '?') + query);
    fetch(home ? '/api/site?home' : '/api/site').then(async r => {
      const body = await r.json();
      if (!r.ok) throw Error(body.error);
      take(body);
      let videos: Video[] = body.videos;
      // This copy was old, and asking for it made the server prepare a new one.
      if (home && body.at && Date.now() - body.at > 3e5) {
        await new Promise(r => setTimeout(r, 6000));
        const newer = gone ? null : await again().then(r => r.ok ? r.json() : null).catch(() => null);
        if (gone) return;
        if (newer) {
          videos = newer.videos;
          take(newer);
        }
      }
      // The saved list is on screen; now see whether Facebook has a newer video and show it.
      // While a new video still has no cover, look a few more times.
      for (let i = 0; i < 5; i++) {
        const { added } = await fetch('/api/site?refresh').then(r => r.json()).catch(() => ({}));
        const fresh = added ? await again('&after=' + Date.now()).catch(() => null) : null;
        if (fresh?.ok) {
          const latest = await fresh.json();
          videos = latest.videos;
          take(latest);
        }
        if (videos.slice(0, 10).every(v => v.thumb)) return;
        await new Promise(r => setTimeout(r, 125000));
        if (gone) return;
      }
    }).catch(() => warn('unavailable'));
    return () => {
      gone = true;
      removeEventListener('popstate', change);
      document.removeEventListener('click', click);
    };
  }, []);
  const name = got?.name || watch?.name || preset?.name || 'Mini Giggles';
  const visitor = useVisitor();
  const viewCounts = useViewCounts(visitor.user?.id);
  const online = useLiveVisitors(!!viewCounts);
  // A reminder email links to /video/…?share=…, which opens that share once the admin is signed in.
  const due = new URLSearchParams(location.search).get('share') || undefined;
  const [sharing, setSharing] = useState<{ video?: Shareable; id?: string } | null>(due ? { id: due } : null);
  // Visitors see the two account links; once signed in they see their likes instead.
  const menu: [string, Key][] = [...pages, ...(visitor.user ? [['account', 'account']] : [['account', 'signIn'], ['register', 'register']]) as [string, Key][]];
  // On a phone the menu is a card that opens with a button. It closes after a choice, a tap elsewhere or Escape.
  const [unfolded, unfold] = useState(false);
  const head = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!unfolded) return;
    const tap = (e: MouseEvent) => {
      const at = e.target as Element;
      if (!head.current?.contains(at) || at.closest('a, nav button')) unfold(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      unfold(false);
      head.current?.querySelector<HTMLElement>('.site-burger')?.focus();
    };
    document.addEventListener('click', tap);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('click', tap);
      document.removeEventListener('keydown', key);
    };
  }, [unfolded]);
  // Coming back from the email, open the account page.
  const signedIn = !!visitor.user;
  useEffect(() => {
    if (!staleLink && !(verifying && signedIn)) return;
    history.replaceState(null, '', '/account');
    show('account');
  }, [signedIn]);
  const ready = !!feed;
  // Sections rise into place as they are scrolled to, and the hero layers lag behind the page.
  useEffect(() => {
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.utils.toArray<HTMLElement>('.site-wrap:not(.site-rise) > h2:not(.site-girls h2, .site-policy h2, .site-story h2), .site-grid, .site-wall, .site-rows > div, .site-faq details, .site-old-head, .site-old .swiper, .site-girls p, .site-subscribe > *, .site-foot > *').forEach(element => {
        gsap.from(element, { y: 56, opacity: 0, duration: .7, ease: 'power3.out', scrollTrigger: { trigger: element, start: 'top 90%', once: true } });
      });
      // Girl Gang: the title pops, cards are dealt in one by one, and the hearts drift at their own speeds.
      if (document.querySelector('.site-girls')) {
        const girls = { trigger: '.site-girls', start: 'top bottom', end: 'bottom top', scrub: .6 };
        gsap.from('.site-girls h2', { scale: .6, opacity: 0, duration: .7, ease: 'back.out(2)', scrollTrigger: { trigger: '.site-girls h2', start: 'top 90%', once: true } });
        gsap.from('.site-arches > *', { y: 90, scale: .8, rotation: i => i % 2 ? 9 : -9, opacity: 0, duration: .7, ease: 'back.out(1.6)', stagger: .1, clearProps: 'all', scrollTrigger: { trigger: '.site-arches', start: 'top 85%', once: true } });
        gsap.from('.site-girls .site-arrows .site-button', { scale: 0, duration: .5, ease: 'back.out(2.5)', stagger: .12, clearProps: 'all', scrollTrigger: { trigger: '.site-girls .site-arrows', start: 'top 95%', once: true } });
        gsap.fromTo('.site-hearts svg', { y: i => 60 + i * 25 }, { y: i => -60 - i * 25, ease: 'none', scrollTrigger: girls });
      }
      // Scrolling down, the sun on the home page sinks and grows a little, like a sunset. Scrolling up brings it back.
      if (document.querySelector('.site-home')) {
        const wide = () => innerWidth >= 800;
        gsap.to('.site-hero:has(.site-home) .b3', { x: () => wide() ? -70 : -24, y: () => wide() ? 300 : 340, scale: 1.3, ease: 'none', scrollTrigger: { trigger: '.site-hero', start: 'top top', end: 'bottom top', scrub: .4, invalidateOnRefresh: true } });
      }
      gsap.to('.site-layers', { yPercent: 22, ease: 'none', scrollTrigger: { trigger: '.site-hero', start: 'top top', end: 'bottom top', scrub: true } });
    });
    return () => media.revert();
  }, [view, ready]);
  const mine = visitor.liked.map(id => feed?.videos.find(v => v.id === id)).filter((v): v is Video => !!v);
  useEffect(() => {
    // A video page keeps the title and address the server gave it.
    if (watch) return;
    const page = view ? headOf(baseOf(view)) : homeHead(got?.seo);
    document.title = pageTitle(page.title, numberOf(view));
    // The page arrived with these tags. They follow when the visitor goes to another page.
    document.querySelector('meta[name=description]')?.setAttribute('content', page.about);
    document.querySelector('link[rel=canonical]')?.setAttribute('href', address + '/' + view);
  }, [got?.seo, view]);
  // "Top viewed" belongs to the Videos page. Elsewhere the list stays newest first.
  const sorting = sort.filter === 'viewed' && baseOf(view) !== 'videos' ? 'newest' : sort.filter;
  const watched = () => (feed?.popular || []).flatMap(id => feed?.videos.find(v => v.id === id) || []);
  const found = (sorting === 'surprise' ? sort.mix : sorting === 'viewed' ? watched() : arrange(feed?.videos || [], sorting)).filter(v => (v.title + ' ' + v.description).toLowerCase().includes(query.toLowerCase()));
  const base = baseOf(view), num = numberOf(view);
  // A later page of the videos starts further down, until the visitor searches or sorts another way.
  const from = base === 'videos' && sort.filter === 'newest' && !query ? (num - 1) * 24 : 0;
  // The hero shows the four newest, so the home page goes on with the next four. Any other order starts at its own first.
  const next = !view && sort.filter === 'newest' && found.length > 4 ? 4 : 0;
  const shown = base === 'videos' ? found.slice(from, from + limit) : found.slice(next, next + 4);
  const latest = feed?.videos[0];
  // Oldest first, never repeating the eight newest.
  const byId = new Map(feed?.videos.map(v => [v.id, v]));
  const past = (feed?.videos || []).slice(8).reverse();
  const older = oldDeck(whole ? past.slice(0, Math.max(16, Math.ceil(past.length / 2))) : (feed?.classics || []).flatMap(id => byId.get(id) || []));
  const hot = (feed?.trending || []).flatMap(id => byId.get(id) || []);
  // The home page shows each video under one heading only.
  const hotNow = hot.slice(0, 4), popular = (feed?.popular || []).flatMap(id => byId.get(id) || []).filter(v => !hotNow.includes(v)).slice(0, 4);
  const desi = (feed?.videos || []).slice(8).filter(v => !hotNow.includes(v) && !popular.includes(v) && topicsOf(v).some(x => x.slug === 'desi' || x.slug === 'comebacks'));
  // Under a video: related ones, mixed anew each time a page opens. Without the full list, its neighbours.
  if (watch && feed && !mix.length) mix = related(watch.video, feed.videos).map(v => v.id);
  const others = !watch ? [] : feed ? mix.flatMap(id => byId.get(id) || []) : error ? watch.more : [];
  // The server's page already shows its videos. They stay until the whole list is here.
  const first = base === 'videos' && view === presetView && !query && sort.filter === 'newest' && !feed ? preset?.videos : undefined;
  const list = first && !error ? <div className="site-grid">{first.map(v => <Card key={v.id} video={v} />)}</div> : error ? <p role="alert">{t('unavailable')}</p> : !feed || !whole && sort.filter !== 'newest' ? <div className="site-grid" role="status" aria-label={t('loading')}>{[0, 1, 2, 3].map(i => <div className="site-blank" key={i} />)}</div> : !shown.length ? <p>{query ? t('noMatch', { query }) : t('empty')}</p> : <div className="site-grid site-pop-in" key={sort.filter + sort.turn}>{shown.map(v => <Card key={v.id} video={v} />)}</div>;
  const bar = <SortBar viewed={base === 'videos'} now={sorting} pick={id => {
    const turn = sort.turn + 1;
    warn('');
    order({ filter: id, turn, mix: id === 'surprise' ? shuffled(feed?.videos || []) : [] });
    more(24);
    if (!whole && id !== 'newest') void all().then(f => f && order(now => now.turn === turn && id === 'surprise' ? { ...now, mix: shuffled(f.videos) } : now));
  }} />;
  const topic = topicAt(base), story = storyAt(view);
  const told = watch && storyOf(watch.video);
  const early = topic && (feed ? topic === trending ? hot : inTopic(topic, feed.videos) : view === presetView ? preset?.videos : undefined);
  // Stories whose video belongs to the category on screen. server/seo.ts links the same ones.
  const tales = topic ? stories.filter(s => early?.some(v => v.id.split('_').at(-1) === s.video.id.split('_').at(-1))) : [];
  return <Visitor.Provider value={visitor}><ViewCounts.Provider value={viewCounts || noCounts}><ShareTo.Provider value={viewCounts ? video => setSharing({ video }) : null}><div className="site" lang="en">
    <header className="site-head" ref={head}>
      <Logo name={name} />
      <button type="button" className="site-button site-burger" aria-expanded={unfolded} aria-controls="site-menu" onClick={() => unfold(!unfolded)}>{unfolded ? <X /> : <Menu />}{t('menu')}</button>
      <nav id="site-menu" className={unfolded ? 'open' : undefined} aria-label="Main">
        {menu.map(([id, label]) => <a key={id} href={'/' + id} aria-current={base === id ? 'page' : undefined}>{t(label)}</a>)}
        {visitor.user && <button type="button" onClick={() => void db.auth.signOut()}>{t('signOut')}</button>}
        <a className="site-more" href={facebook} target="_blank" rel="noreferrer">{t('follow')}<ArrowUpRight aria-hidden="true" /></a>
      </nav>
      <div className="site-tools">
        <NightSwitch />
        <a className="site-button hot site-follow" href={facebook} target="_blank" rel="noreferrer">{t('follow')}<ArrowUpRight /></a>
      </div>
    </header>
    <main>
      {view === '' && <>
        <Hero className="site-split site-home">
            <div className="site-rise">
              <Headline first={t('headline1')} second={t('headline2')} />
              <p className="site-tagline">{t('tagline')}</p>
              <p>{t('intro')}</p>
              <div className="site-actions">
                <a className="site-button hot" href={latest?.page || latest?.url || facebook} {...(latest?.page ? {} : { target: '_blank', rel: 'noreferrer' })}><Play />{t(latest ? 'watchLatest' : 'watchFacebook')}</a>
                <a className="site-button" href="/videos">{t('allVideos')}</a>
              </div>
            </div>
            <Hand videos={(feed?.videos || []).slice(0, 4)} />
        </Hero>
        <nav className="site-jump" aria-label={t('sections')}>
          <button type="button" onClick={() => jumpTo('fresh')}>{t('latestShort')}</button>
          {hotNow.length > 0 && <button type="button" onClick={() => jumpTo('trending')}>{t('trendingShort')}</button>}
          <button type="button" onClick={() => jumpTo('topics')}>{t('topics')}</button>
          {desi.length > 0 && <button type="button" onClick={() => jumpTo('desi')}>{t('desiShort')}</button>}
          {older.length > 0 && <button type="button" onClick={() => jumpTo('old')}>{t('classicShort')}</button>}
          <button type="button" onClick={() => jumpTo('stories')}>{t('stories')}</button>
        </nav>
        <div className="site-wrap" id="fresh">
          <h2>{t('fresh')}</h2>
          {bar}
          {list}
          {found.length > 4 && <a className="site-button" href="/videos">{t('seeAll', { count: feed?.total || found.length })}</a>}
          {hotNow.length > 0 && <>
            <h2 className="site-next" id="trending">{t('trending')}</h2>
            <div className="site-grid">{hotNow.map(v => <Card key={v.id} video={v} />)}</div>
            <a className="site-button" href="/topic/trending">{t('seeTrending')}</a>
          </>}
          <h2 className="site-next" id="topics">{t('topicsTitle')}</h2>
          <TopicLinks />
          {popular.length > 0 && <>
            <h2 className="site-next">{t('popular')}</h2>
            <div className="site-grid">{popular.map(v => <Card key={v.id} video={v} />)}</div>
          </>}
        </div>
        {desi.length > 0 && <Shelf pool={desi} need={() => void all()} />}
        {older.length > 0 && <Carousel pool={older} need={() => void all()} />}
        <div className="site-wrap" id="stories">
          <h2>{t('storiesTitle')}</h2>
          <StoryGrid list={stories.slice(0, 4)} />
          <a className="site-button" href="/stories">{t('allStories')}</a>
        </div>
      </>}
{watch && <>
        <Hero className="site-watch">
          <div>
            <Player video={watch.video} auto={auto} />
            <Follow to={facebook} />
          </div>
          <div>
            <Crumbs video={watch.video} />
            <Title>{watch.video.title}</Title>
            <small>{watch.video.published && day(watch.video.published)}{watch.video.duration ? ' · ' + Math.round(watch.video.duration) + 's' : ''}<Views id={watch.video.id} /></small>
            <p dir="auto">{watch.video.description}</p>
            <div className="site-actions">
              <a className="site-button hot" href={watch.video.url} target="_blank" rel="noreferrer"><Play />{t('watchFacebook')}</a>
              {viewCounts && <button type="button" className="site-button" onClick={() => setSharing({ video: watch.video })}><Forward aria-hidden="true" />Share to groups</button>}
              {told && <a className="site-button" href={'/story/' + told.slug}>{t('readStory')}</a>}
              <a className="site-button" href="/videos">{t('allVideos')}</a>
              <button type="button" className="site-button site-auto" aria-pressed={auto} onClick={flip}><Play aria-hidden="true" />{t(auto ? 'autoplayOn' : 'autoplayOff')}</button>
            </div>
            <Share title={watch.video.title} />
            <VideoTopics video={watch.video} />
          </div>
        </Hero>
        <div className="site-wrap">
          <h2>{t('moreGiggles')}</h2>
          {others.length ? <div className="site-grid">{others.slice(0, limit).map(v => <Card key={v.id} video={v} />)}</div> : !error && list}
          {others.length > limit && <button className="site-button" onClick={() => more(limit + 24)}>{t('showMore')}</button>}
        </div>
      </>}
      {base === 'videos' && <>
        <Hero>
        <Title>{t('allVideos')}</Title>
        <p>{t('videosText')}</p>
        <label className="site-search"><Search aria-hidden="true" /><input aria-label={t('search')} placeholder={t('search')} value={query} onChange={e => {
          search(e.target.value);
          more(24);
        }} /></label>
        <div className="site-actions"><a className="site-button" href="/topics">{t('topicsTitle')}</a></div>
        </Hero>
        <div className="site-wrap">
        {bar}
        {list}
        <div className="site-actions">
          <Newer base="videos" n={from ? num : 1} />
          {found.length > from + limit && <More href={'/videos/' + ((from + limit) / 24 + 1)} show={() => more(limit + 24)} />}
        </div>
        </div>
      </>}
      {view === 'topics' && <>
        <Hero>
          <Title>{t('topicsTitle')}</Title>
          <p>{t('topicsText')}</p>
        </Hero>
        <div className="site-wrap">{feed && !error ? <TopicGrid videos={feed.videos} hot={hot} /> : <>{list}{error && <TopicLinks />}</>}</div>
      </>}
      {topic && <>
        <Hero>
          <Title>{topic.heading}</Title>
          <p>{topic.intro}</p>
          <div className="site-actions"><a className="site-button" href="/topics">{t('allTopics')}</a></div>
        </Hero>
        <div className="site-wrap">{early ? <TopicVideos key={view} videos={early} ranked={topic === trending} base={base} page={feed ? num : 1} /> : list}</div>
        {tales.length > 0 && <div className="site-wrap">
          <h2>{t('topicStories')}</h2>
          <StoryGrid list={tales} />
        </div>}
        <TopicEnd topic={topic} />
      </>}
      {view === 'stories' && <>
        <Hero>
          <Title>{t('storiesTitle')}</Title>
          <p>{t('storiesText')}</p>
        </Hero>
        <div className="site-wrap"><StoryGrid /></div>
      </>}
      {story && <>
        <Hero>
          <Title>{story.name}</Title>
          <p>{t('readTime', { count: minutes(story) })}</p>
          <div className="site-actions"><a className="site-button" href="/stories">{t('allStories')}</a></div>
        </Hero>
        <StoryText story={story}><Card video={byId.get(story.video.id) || { ...story.video, description: '', url: facebook, thumb: '/cover/' + story.video.id.split('_')[1] + '.jpg' }} /></StoryText>
      </>}
      {view === 'contact' && <>
        <Hero>
          <Title>{t('contactTitle')}</Title>
          <p>{t('contactText')}</p>
        </Hero>
        <Contact facebook={facebook} />
      </>}
      {view === 'terms' && <>
        <Hero>
          <Title>{t('terms')}</Title>
          <p>{t('lastUpdated', { date: termsDate })}</p>
        </Hero>
        <Terms facebook={facebook} />
      </>}
      {view === 'gallery' && <>
        <Hero>
          <Title>{t('gallery')}</Title>
          <p>{t('galleryText')}</p>
        </Hero>
        <div className="site-wrap">{feed && !error ? <Gallery pictures={feed.pictures || []} /> : list}</div>
      </>}
      {view === 'about' && <>
        <Hero className="site-about">
          <div className="site-rise">
            <Title>{t('aboutTitle', { name })}</Title>
            <p>{t('about1', { name })}</p>
            <p>{t('about2')}</p>
          </div>
          <div className="site-note">
            <h2>{t('neverMiss')}</h2>
            <p>{t('neverText')}</p>
            <div className="site-actions"><a className="site-button hot" href={facebook} target="_blank" rel="noreferrer">{t('followFacebook')}<ArrowUpRight /></a></div>
          </div>
        </Hero>
        <div className="site-band">
          <div className="site-wrap">
            <h2>{t('find')}</h2>
            <dl className="site-rows">
              <div><dt>{t('desi')}</dt><dd>{t('desiText')}</dd></div>
              <div><dt>{t('little')}</dt><dd>{t('littleText')}</dd></div>
              <div><dt>{t('quick')}</dt><dd>{t('quickText')}</dd></div>
            </dl>
          </div>
        </div>
        {latest && <div className="site-wrap">
          <h2>{t('startWith')}</h2>
          <div className="site-grid">{feed!.videos.slice(0, 4).map(v => <Card key={v.id} video={v} />)}</div>
          <a className="site-button" href="/videos">{t('browse')}</a>
        </div>}
        <div className="site-wrap site-faq">
          <h2>{t('goodToKnow')}</h2>
          <details><summary>{t('q1')}</summary><p>{t('a1')}</p></details>
          <details><summary>{t('q2')}</summary><p>{t('a2')}</p></details>
          <details><summary>{t('q3')}</summary><p>{t('a3')} <a href={facebook} target="_blank" rel="noreferrer">{t('followFacebook')}</a></p></details>
        </div>
      </>}
      {view === 'privacy' && <>
        <Hero>
          <Title>{t('privacy')}</Title>
          <p>{t('lastUpdated', { date: updated })}</p>
        </Hero>
        <Privacy facebook={facebook} settings={() => ask(true)} />
      </>}
      {(view === 'account' || view === 'register') && <>
        <Hero>
          {visitor.user ? <AccountHeader user={visitor.user} videos={mine} /> : <>
            <Title>{t('joinTitle')}</Title>
            <p>{t('signInToSave')}</p>
          </>}
          {verifying && visitor.user && <p className="site-flag" role="status">{t('verified')}</p>}
          {staleLink && !visitor.user && <p className="site-flag" role="alert">{t('linkExpired')}</p>}
        </Hero>
        <div className="site-wrap">
          {visitor.user
            ? <Dashboard key={visitor.user.id} user={visitor.user} videos={mine} ready={!!feed} card={v => <Card key={v.id} video={v} />} />
            : <SignIn key={view} joining={view === 'register'} />}
        </div>
      </>}
      <Subscribe />
    </main>
    <footer>
      <div className="site-foot">
        <div>
          <img className="site-badge" src="/logo.webp" width="420" height="506" alt={name} loading="lazy" />
          <p>{t('footText')}</p>
        </div>
        <nav aria-label={t('explore')}>
          <h2>{t('explore')}</h2>
          {menu.map(([id, label]) => <a key={id} href={'/' + id}>{t(label)}</a>)}
          <a href="/topics">{t('topics')}</a>
          <a href="/contact">{t('contact')}</a>
        </nav>
        <nav aria-label={t('ourPages')}>
          <h2>{t('ourPages')}</h2>
          {(got?.pages?.length ? got.pages : [{ name, url: facebook }]).map(p => <a key={p.url} href={p.url} target="_blank" rel="noreferrer">{p.name}<ArrowUpRight /></a>)}
        </nav>
      </div>
      <small>© {new Date().getFullYear()} {name} · <a href="/privacy">{t('privacy')}</a> · <a href="/terms">{t('terms')}</a> · <button type="button" className="site-link" onClick={() => ask(true)}>{t('cookies')}</button></small>
    </footer>
    <Picks wait={asking || unfolded} trending={(got?.trending || []).flatMap(id => got!.videos.find(v => v.id === id) || [])} popular={(got?.popular || []).flatMap(id => got!.videos.find(v => v.id === id) || [])} />
    {asking && <Cookies choose={yes => {
      decide(yes);
      ask(false);
    }} />}
    <nav className="site-float" aria-label="TikTok, Instagram">
      <ToTop />
      {viewCounts && online !== undefined && <div className="site-live" title={t('liveNote')}><strong>{online}</strong><span>{t('liveNow')}</span></div>}
      {viewCounts && <button type="button" className="site-to-list" aria-label="Share to groups" onClick={() => setSharing({})}><Forward aria-hidden="true" /><span>Share to groups</span></button>}
      {watch && <AutoplaySwitch on={auto} flip={flip} />}
      <SoundToggle />
      <a className="tiktok" href="https://www.tiktok.com/@minigigglez" target="_blank" rel="noreferrer" aria-label="TikTok" onClick={e => openInApp(e, 'com.zhiliaoapp.musically')}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4v11a4.5 4.5 0 1 1-4.5-4.5M14 4c.4 3 2.6 5 5.5 5.2" /></svg>
        <span aria-hidden="true">TikTok</span>
      </a>
      <a className="instagram" href="https://www.instagram.com/minigigglez/" target="_blank" rel="noreferrer" aria-label="Instagram" onClick={e => openInApp(e, 'com.instagram.android')}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5.5" /><circle cx="12" cy="12" r="4.2" /><path d="M17.3 6.7h.01" /></svg>
        <span aria-hidden="true">Instagram</span>
      </a>
    </nav>
    {viewCounts && sharing && <Suspense><SharePanel video={sharing.video} open={sharing.id} close={() => setSharing(null)} /></Suspense>}
  </div></ShareTo.Provider></ViewCounts.Provider></Visitor.Provider>;
}
