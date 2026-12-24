import { useEffect, useRef, useState } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import type { Swiper as SwiperClass } from 'swiper';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { A11y, Autoplay, EffectCards, EffectCoverflow, Keyboard, Navigation } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/effect-coverflow';
import 'swiper/css/effect-cards';
import { Laugh, ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, Heart, History, Hourglass, Menu, Pause, Play, RotateCcw, Search, Shuffle, Sparkles, Volume2, VolumeX, X, Zap } from 'lucide-react';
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
import { address, headOf } from '../server/heads';
import { inTopic, topicAt } from '../server/topics';
import { minutes, stories, storyAt, storyOf } from '../server/stories';
import { StoryGrid, StoryText } from './Stories';
import { Contact, Terms, termsDate } from './Legal';
import { TopicEnd, TopicGrid, TopicLinks, VideoTopics } from './Topics';
import Gallery, { type Picture } from './Gallery';
import { useLikes, useVisitor, Visitor } from './likes';
import { arrival, db } from './data';
import { t, type Key } from './words';

gsap.registerPlugin(ScrollTrigger);

type Video = { id: string; title: string; description: string; url: string; thumb?: string; published?: string; duration?: number; page?: string };
type Feed = { seo?: { domain: string; title: string; about: string }; name: string; pages?: { name: string; url: string }[]; videos: Video[]; pictures?: Picture[] };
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
const known = (path: string) => views.includes(viewAt(path)) || !!topicAt(path) || !!storyAt(path);
const section = () => watch ? 'watch' : known(location.pathname) ? viewAt(location.pathname) : '';
const verifying = arrival.get('type') === 'signup';
const staleLink = arrival.has('error_description');
// Videos carry no category, so the girls' shelf is picked from the words in each title and description.
const girlWords = /\b(girls?|larki(?:yan|yon)?|ladki(?:yan|yon)?|beti(?:yan)?|bachi|bachchi|gudiya|princess|sister|behen|daughter)\b|لڑکی|لڑکیاں|بیٹی|بچی|गर्ल|लड़की|बेटी/i;
const jumpTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });

const facebook = 'https://www.facebook.com/theminigiggles';

const filters = [
  { id: 'newest', Icon: Sparkles },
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
function oldDeck(older: Video[]) {
  const pool = older.slice(0, Math.max(16, Math.ceil(older.length / 2)));
  if (!deal.length) {
    const before = new Set(recent());
    const ids = shuffled(pool).map(v => v.id);
    deal = [...ids.filter(id => !before.has(id)), ...ids.filter(id => before.has(id))];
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
function Shot({ video, eager, auto, link }: { video?: Video; eager?: boolean; auto?: boolean; link?: { tabIndex: number } }) {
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
  // A hero card that is no longer on top goes back to its picture.
  const covered = link?.tabIndex === -1;
  useEffect(() => {
    if (!covered) return;
    hover.current.over = false;
    clearTimeout(hover.current.timer);
    play('');
    showing(false);
    wait(false);
  }, [covered]);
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
    {link && video
      ? <a className="site-play" href={video.url} target="_blank" rel="noreferrer" tabIndex={link.tabIndex} aria-label={video.title}><Play aria-hidden="true" /></a>
      : <span className="site-play" aria-hidden="true"><Play /></span>}
  </span>;
}

function Card({ video, auto }: { video: Video; auto?: boolean }) {
  const { liked, toggle } = useLikes();
  const on = liked.includes(video.id);
  return <div className="site-item">
    <button type="button" className="site-like" aria-pressed={on} aria-label={t(on ? 'unlike' : 'like') + ' ' + video.title} onClick={e => {
      e.stopPropagation();
      void toggle(video.id);
    }}><Heart aria-hidden="true" /></button>
    <a className="site-card" href={video.page || video.url} {...(video.page ? {} : { target: '_blank', rel: 'noreferrer' })}>
    <Shot video={video} auto={auto} />
    <strong dir="auto">{video.title}</strong>
    <small>{video.published && new Date(video.published).toLocaleDateString()}{video.duration ? ' · ' + Math.round(video.duration) + 's' : ''}</small>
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

// The three newest videos as a stack of cards. Tapping the top card (or swiping) deals the next one.
function Deck({ videos }: { videos: Video[] }) {
  const [active, turn] = useState(0);
  const [deck, hold] = useState<SwiperClass>();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Auto-play starts on its own unless the visitor prefers less movement. It waits while pointed at or focused.
  const [running, run] = useState(!still);
  const [resting, rest] = useState(false);
  useEffect(() => {
    if (!deck || deck.destroyed) return;
    if (running && !resting) deck.autoplay.start();
    else deck.autoplay.stop();
  }, [deck, running, resting]);
  return <div className={'site-deck' + (running && !resting ? ' rolling' : '')} onPointerEnter={e => {
    if (e.pointerType === 'mouse') rest(true);
  }} onPointerLeave={() => rest(false)} onFocus={e => {
    if (e.target.matches(':focus-visible')) rest(true);
  }} onBlur={e => {
    if (!e.currentTarget.contains(e.relatedTarget)) rest(false);
  }}>
    <Swiper
      modules={[A11y, Autoplay, EffectCards, Keyboard]}
      autoplay={still ? false : { delay: 4500, disableOnInteraction: false }}
      keyboard={{ enabled: true, onlyInViewport: true }}
      effect="cards"
      cardsEffect={{ perSlideOffset: 11, perSlideRotate: still ? 0 : 5, slideShadows: false }}
      rewind
      grabCursor
      speed={still ? 0 : 450}
      onSwiper={hold}
      onSlideChange={s => turn(s.activeIndex)}
      onClick={(s, e) => {
        if (!(e.target as Element).closest('a')) s.slideNext();
      }}
    >
      {videos.map((v, i) => <SwiperSlide key={v.id}>
        <div className={'site-deal' + (i === active ? ' on' : '')}>
          <span className="site-new">{t('latestVideo')}</span>
          <Shot video={v} eager link={{ tabIndex: i === active ? 0 : -1 }} />
        </div>
      </SwiperSlide>)}
    </Swiper>
    <div className="site-controls">
      <button type="button" className="site-step" aria-label={t('previous')} onClick={() => deck?.slideTo((active + videos.length - 1) % videos.length)}><ArrowLeft aria-hidden="true" /></button>
      <div className="site-dots">
        {videos.map((v, i) => <button key={v.id} type="button" aria-label={v.title} aria-current={i === active || undefined} onClick={() => deck?.slideTo(i)} />)}
      </div>
      <button type="button" className="site-step" aria-label={t('next')} onClick={() => deck?.slideTo((active + 1) % videos.length)}><ArrowRight aria-hidden="true" /></button>
      {!still && <button type="button" className="site-step" aria-label={t(running ? 'pauseSlides' : 'playSlides')} onClick={() => {
        run(!running);
        rest(false);
      }}>{running ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}</button>}
    </div>
  </div>;
}

// Shows 16 of the pool; each reset steps on to the next 16 and wraps round at the end.
function Carousel({ pool }: { pool: Video[] }) {
  const [start, jump] = useState(0);
  const videos = pool.slice(start, start + 16);
  const total = pool.length;
  const showing = videos.map(v => v.id).join();
  useEffect(() => {
    if (total > 32) remember(videos, total);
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
    {pool.length > 16 && <button type="button" className="site-button site-reset" onClick={() => jump(start + 16 < pool.length ? start + 16 : 0)}><RotateCcw key={start} aria-hidden="true" />{t('reset')}</button>}
  </div>;
}

// Twelve at a time fills whole pages of three, two or one; Reset steps on to the next twelve.
const girlSet = 12;
function Girls({ pool }: { pool: Video[] }) {
  const [start, jump] = useState(0);
  const videos = pool.slice(start, start + girlSet);
  const row = useRef<HTMLDivElement>(null);
  const move = (direction: number) => {
    const element = row.current;
    if (!element) return;
    // Move by a whole page of cards, so none is left half showing.
    const style = getComputedStyle(element);
    const page = element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) + parseFloat(style.columnGap);
    element.scrollBy({ left: direction * page, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  return <div className="site-girls" id="girls">
    <div className="site-hearts" aria-hidden="true">{[1, 2, 3, 4, 5, 6].map(i => <Heart key={i} />)}</div>
    <div className="site-wrap">
      <h2>{t('girls')}</h2>
      <p>{t('girlsText')}</p>
      <div className="site-arches" key={start} ref={row}>{videos.map(v => <Card key={v.id} video={v} />)}</div>
      <div className="site-arrows site-nudge">
        <button type="button" className="site-button" aria-label={t('previous')} onClick={() => move(-1)}><ArrowLeft /></button>
        <button type="button" className="site-button" aria-label={t('next')} onClick={() => move(1)}><ArrowRight /></button>
      </div>
      {pool.length > girlSet && <button type="button" className="site-button site-reset" onClick={() => jump(start + girlSet < pool.length ? start + girlSet : 0)}><RotateCcw key={start} aria-hidden="true" />{t('reset')}</button>}
    </div>
  </div>;
}

// A laughing speech bubble and a name whose letters bounce in one by one.
function Logo({ name }: { name: string }) {
  return <a className="site-name" href="/" dir="ltr" aria-label={name}>
    <svg className="site-mark" viewBox="0 0 64 64" aria-hidden="true">
      <path className="bubble" d="M32 4C16 4 4 15 4 29c0 8 4 15 11 19l-3 12 14-7c2 .4 4 .5 6 .5 16 0 28-11 28-24.5S48 4 32 4z" />
      <path className="eyes" d="M17 24q4-6 9 0M38 24q4-6 9 0" />
      <g className="mouth">
        <path d="M18 31h28q-2 14-14 14T18 31z" />
        <path className="tongue" d="M25 42q7-7 14 0-7 5-14 0z" />
      </g>
    </svg>
    <span className="site-word" aria-hidden="true">{[...name].map((letter, i) => <span key={i} style={{ animationDelay: 220 + i * 55 + 'ms' }}>{letter === ' ' ? '\u00a0' : letter}</span>)}</span>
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

function SortBar({ now, pick }: { now: string; pick: (id: string) => void }) {
  return <div className="site-filters" role="group" aria-label={t('sort')}>
    {filters.map(({ id, Icon }) => <button key={id} type="button" className={'site-button ' + id} aria-pressed={now === id} onClick={() => pick(id)}><Icon aria-hidden="true" />{t(id)}</button>)}
  </div>;
}

// The videos of one topic, with their own sorting.
function TopicVideos({ videos }: { videos: Video[] }) {
  const [sort, order] = useState({ filter: 'newest', turn: 0, mix: [] as Video[] });
  const [limit, more] = useState(24);
  const sorted = sort.filter === 'surprise' ? sort.mix : arrange(videos, sort.filter);
  return <>
    <SortBar now={sort.filter} pick={id => {
      order({ filter: id, turn: sort.turn + 1, mix: id === 'surprise' ? shuffled(videos) : [] });
      more(24);
    }} />
    <div className="site-grid site-pop-in" key={sort.filter + sort.turn}>{sorted.slice(0, limit).map(v => <Card key={v.id} video={v} />)}</div>
    {sorted.length > limit && <button type="button" className="site-button" onClick={() => more(limit + 24)}>{t('showMore')}</button>}
  </>;
}

// Stays the same while the page is open, so nothing moves when the list is refreshed.
let mix: string[] = [];
export default function Site() {
  const [view, show] = useState(section);
  const [feed, load] = useState<Feed>();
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
      if (watch || !link || link.target || link.origin !== location.origin || link.hash || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      if (link.pathname !== '/' && !known(link.pathname)) return;
      e.preventDefault();
      if (link.pathname !== location.pathname) history.pushState(null, '', link.pathname);
      show(section());
      scrollTo(0, 0);
    };
    let gone = false;
    addEventListener('popstate', change);
    document.addEventListener('click', click);
    fetch('/api/site').then(async r => {
      const body = await r.json();
      if (!r.ok) throw Error(body.error);
      load(body);
      let videos: Video[] = body.videos;
      // The saved list is on screen; now see whether Facebook has a newer video and show it.
      // While a new video still has no cover, look a few more times.
      for (let i = 0; i < 5; i++) {
        const { added } = await fetch('/api/site?refresh').then(r => r.json()).catch(() => ({}));
        const fresh = added ? await fetch('/api/site?after=' + Date.now()).catch(() => null) : null;
        if (fresh?.ok) {
          const latest = await fresh.json();
          videos = latest.videos;
          load(latest);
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
  const name = feed?.name || watch?.name || preset?.name || 'Mini Giggles';
  const visitor = useVisitor();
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
      gsap.to('.site-layers', { yPercent: 22, ease: 'none', scrollTrigger: { trigger: '.site-hero', start: 'top top', end: 'bottom top', scrub: true } });
    });
    return () => media.revert();
  }, [view, ready]);
  const mine = visitor.liked.map(id => feed?.videos.find(v => v.id === id)).filter((v): v is Video => !!v);
  useEffect(() => {
    // A video page keeps the title and address the server gave it.
    if (watch) return;
    const page = headOf(view), seo = view ? undefined : feed?.seo;
    document.title = seo?.title || page.title;
    // The page arrived with these tags. They follow when the visitor goes to another page.
    document.querySelector('meta[name=description]')?.setAttribute('content', seo?.about || page.about);
    document.querySelector('link[rel=canonical]')?.setAttribute('href', address + '/' + view);
  }, [feed?.seo, view]);
  const found = (sort.filter === 'surprise' ? sort.mix : arrange(feed?.videos || [], sort.filter)).filter(v => (v.title + ' ' + v.description).toLowerCase().includes(query.toLowerCase()));
  const shown = view === 'videos' ? found.slice(0, limit) : found.slice(0, 8);
  const latest = feed?.videos[0];
  // Oldest first, never repeating the eight under "Fresh giggles".
  const older = oldDeck((feed?.videos || []).slice(8).reverse());
  const girls = (feed?.videos || []).filter(v => girlWords.test(v.title + ' ' + v.description));
  // Under a video: related ones, mixed anew each time a page opens. Without the full list, its neighbours.
  if (watch && feed && !mix.length) mix = related(watch.video, feed.videos).map(v => v.id);
  const byId = new Map(feed?.videos.map(v => [v.id, v]));
  const others = !watch ? [] : feed ? mix.flatMap(id => byId.get(id) || []) : error ? watch.more : [];
  const list = error ? <p role="alert">{t('unavailable')}</p> : !feed ? <div className="site-grid" role="status" aria-label={t('loading')}>{[0, 1, 2, 3].map(i => <div className="site-blank" key={i} />)}</div> : !shown.length ? <p>{query ? t('noMatch', { query }) : t('empty')}</p> : <div className="site-grid site-pop-in" key={sort.filter + sort.turn}>{shown.map(v => <Card key={v.id} video={v} />)}</div>;
  const bar = <SortBar now={sort.filter} pick={id => {
    order({ filter: id, turn: sort.turn + 1, mix: id === 'surprise' ? shuffled(feed?.videos || []) : [] });
    more(24);
  }} />;
  const topic = topicAt(view), story = storyAt(view);
  const told = watch && storyOf(watch.video);
  const early = topic && (feed ? inTopic(topic, feed.videos) : view === presetView ? preset?.videos : undefined);
  return <Visitor.Provider value={visitor}><div className="site" lang="en">
    <header className="site-head" ref={head}>
      <Logo name={name} />
      <button type="button" className="site-button site-burger" aria-expanded={unfolded} aria-controls="site-menu" onClick={() => unfold(!unfolded)}>{unfolded ? <X /> : <Menu />}{t('menu')}</button>
      <nav id="site-menu" className={unfolded ? 'open' : undefined} aria-label="Main">
        {menu.map(([id, label]) => <a key={id} href={'/' + id} aria-current={view === id ? 'page' : undefined}>{t(label)}</a>)}
        {visitor.user && <button type="button" onClick={() => void db.auth.signOut()}>{t('signOut')}</button>}
      </nav>
      <div className="site-tools">
        <a className="site-button hot site-follow" href={facebook} target="_blank" rel="noreferrer">{t('follow')}<ArrowUpRight /></a>
      </div>
    </header>
    <main>
      {view === '' && <>
        <Hero className="site-split">
            <div className="site-rise">
              <Headline first={t('headline1')} second={t('headline2')} />
              <p>{t('intro', { name })}</p>
              <div className="site-actions">
                <a className="site-button hot" href={latest?.url || facebook} target="_blank" rel="noreferrer"><Play />{t(latest ? 'watchLatest' : 'watchFacebook')}</a>
                <a className="site-button" href="/videos">{t('allVideos')}</a>
              </div>
            </div>
            {/* One frame for both, so the card keeps its size and place when the videos arrive. */}
            <div className="site-stage">{latest ? <Deck key={latest.id} videos={feed!.videos.slice(0, 6)} /> : !feed && !error ? <div className="site-deck" role="status" aria-label={t('loading')}>
              <div className="site-deal"><Shot eager /></div>
              <div className="site-controls" />
            </div> : <a className="site-tv" href={facebook} target="_blank" rel="noreferrer" aria-label={t('watchFacebook')}>
              <Shot />
            </a>}</div>
        </Hero>
        <nav className="site-jump" aria-label={t('sections')}>
          <button type="button" onClick={() => jumpTo('fresh')}>{t('fresh')}</button>
          <button type="button" onClick={() => jumpTo('topics')}>{t('topics')}</button>
          {older.length > 0 && <button type="button" onClick={() => jumpTo('old')}>{t('oldVibes')}</button>}
          {girls.length > 0 && <button type="button" onClick={() => jumpTo('girls')}>{t('girls')}</button>}
          <button type="button" onClick={() => jumpTo('subscribe')}>{t('subscribeShort')}</button>
        </nav>
        <div className="site-wrap" id="fresh">
          <h2>{t('fresh')}</h2>
          {bar}
          {list}
          {found.length > 8 && <a className="site-button" href="/videos">{t('seeAll', { count: found.length })}</a>}
          <h2 className="site-next" id="topics">{t('topicsTitle')}</h2>
          <TopicLinks />
          <h2 className="site-next">{t('storiesTitle')}</h2>
          <StoryGrid list={stories.slice(0, 4)} />
          <a className="site-button" href="/stories">{t('allStories')}</a>
        </div>
        {older.length > 0 && <Carousel pool={older} />}
        {girls.length > 0 && <Girls pool={girls} />}
      </>}
{watch && <>
        <Hero className="site-watch">
          <div>
            <Player video={watch.video} auto={auto} />
            <Follow to={facebook} />
          </div>
          <div>
            <h1 dir="auto">{watch.video.title}</h1>
            <small>{watch.video.published && new Date(watch.video.published).toLocaleDateString()}{watch.video.duration ? ' · ' + Math.round(watch.video.duration) + 's' : ''}</small>
            <p dir="auto">{watch.video.description}</p>
            <div className="site-actions">
              <a className="site-button hot" href={watch.video.url} target="_blank" rel="noreferrer"><Play />{t('watchFacebook')}</a>
              {told && <a className="site-button" href={'/story/' + told.slug}>{t('readStory')}</a>}
              <a className="site-button" href="/videos">{t('allVideos')}</a>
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
      {view === 'videos' && <>
        <Hero>
        <h1>{t('allVideos')}</h1>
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
        {found.length > limit && <button className="site-button" onClick={() => more(limit + 24)}>{t('showMore')}</button>}
        </div>
      </>}
      {view === 'topics' && <>
        <Hero>
          <h1>{t('topicsTitle')}</h1>
          <p>{t('topicsText')}</p>
        </Hero>
        <div className="site-wrap">{feed && !error ? <TopicGrid videos={feed.videos} /> : <>{list}{error && <TopicLinks />}</>}</div>
      </>}
      {topic && <>
        <Hero>
          <h1>{topic.heading}</h1>
          <p>{topic.intro}</p>
          <div className="site-actions"><a className="site-button" href="/topics">{t('allTopics')}</a></div>
        </Hero>
        <div className="site-wrap">{early ? <TopicVideos key={view} videos={early} /> : list}</div>
        <TopicEnd topic={topic} />
      </>}
      {view === 'stories' && <>
        <Hero>
          <h1>{t('storiesTitle')}</h1>
          <p>{t('storiesText')}</p>
        </Hero>
        <div className="site-wrap"><StoryGrid /></div>
      </>}
      {story && <>
        <Hero>
          <h1>{story.name}</h1>
          <p>{t('readTime', { count: minutes(story) })}</p>
          <div className="site-actions"><a className="site-button" href="/stories">{t('allStories')}</a></div>
        </Hero>
        <StoryText story={story}><Card video={byId.get(story.video.id) || { ...story.video, description: '', url: facebook, thumb: '/cover/' + story.video.id.split('_')[1] + '.jpg' }} /></StoryText>
      </>}
      {view === 'contact' && <>
        <Hero>
          <h1>{t('contactTitle')}</h1>
          <p>{t('contactText')}</p>
        </Hero>
        <Contact facebook={facebook} />
      </>}
      {view === 'terms' && <>
        <Hero>
          <h1>{t('terms')}</h1>
          <p>{t('lastUpdated', { date: termsDate })}</p>
        </Hero>
        <Terms facebook={facebook} />
      </>}
      {view === 'gallery' && <>
        <Hero>
          <h1>{t('gallery')}</h1>
          <p>{t('galleryText')}</p>
        </Hero>
        <div className="site-wrap">{feed && !error ? <Gallery pictures={feed.pictures || []} /> : list}</div>
      </>}
      {view === 'about' && <>
        <Hero className="site-about">
          <div className="site-rise">
            <h1>{t('aboutTitle', { name })}</h1>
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
          <h1>{t('privacy')}</h1>
          <p>{t('lastUpdated', { date: updated })}</p>
        </Hero>
        <Privacy facebook={facebook} settings={() => ask(true)} />
      </>}
      {(view === 'account' || view === 'register') && <>
        <Hero>
          {visitor.user ? <AccountHeader user={visitor.user} videos={mine} /> : <>
            <h1>{t('joinTitle')}</h1>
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
          <strong>{name}</strong>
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
          {(feed?.pages?.length ? feed.pages : [{ name, url: facebook }]).map(p => <a key={p.url} href={p.url} target="_blank" rel="noreferrer">{p.name}<ArrowUpRight /></a>)}
        </nav>
      </div>
      <small>© {new Date().getFullYear()} {name} · <a href="/privacy">{t('privacy')}</a> · <a href="/terms">{t('terms')}</a> · <button type="button" className="site-link" onClick={() => ask(true)}>{t('cookies')}</button></small>
    </footer>
    {asking && <Cookies choose={yes => {
      decide(yes);
      ask(false);
    }} />}
    <nav className="site-float" aria-label="TikTok, Instagram">
      <ToTop />
      {watch && <AutoplaySwitch on={auto} flip={flip} />}
      <SoundToggle />
      <a className="tiktok" href="https://www.tiktok.com/@minigigglez" target="_blank" rel="noreferrer" aria-label="TikTok">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4v11a4.5 4.5 0 1 1-4.5-4.5M14 4c.4 3 2.6 5 5.5 5.2" /></svg>
        <span aria-hidden="true">TikTok</span>
      </a>
      <a className="instagram" href="https://www.instagram.com/minigigglez/" target="_blank" rel="noreferrer" aria-label="Instagram">
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5.5" /><circle cx="12" cy="12" r="4.2" /><path d="M17.3 6.7h.01" /></svg>
        <span aria-hidden="true">Instagram</span>
      </a>
    </nav>
  </div></Visitor.Provider>;
}
