import { useEffect, useRef, useState } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { A11y, EffectCoverflow, Keyboard, Navigation } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/effect-coverflow';
import { ArrowLeft, ArrowRight, ArrowUpRight, History, Hourglass, Play, RotateCcw, Search, Shuffle, Smile, Sparkles, Zap } from 'lucide-react';
import './site.css';

type Video = { id: string; title: string; description: string; url: string; thumb?: string; published?: string; duration?: number };
type Feed = { name: string; pages?: { name: string; url: string }[]; videos: Video[] };
const menu = [['', 'Home'], ['videos', 'Videos'], ['about', 'About']];
const section = () => menu.some(([id]) => id === location.hash.slice(1)) ? location.hash.slice(1) : '';

const facebook = 'https://www.facebook.com/theminigiggles';

const filters = [
  { id: 'newest', label: 'Newest', Icon: Sparkles },
  { id: 'longest', label: 'Longest', Icon: Hourglass },
  { id: 'shortest', label: 'Shortest', Icon: Zap },
  { id: 'oldest', label: 'Oldest', Icon: History },
  { id: 'surprise', label: 'Surprise me', Icon: Shuffle }
];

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

const previews = new Map<string, Promise<string>>();
function previewOf(id: string) {
  if (!previews.has(id)) previews.set(id, fetch('/api/site?preview=' + encodeURIComponent(id)).then(async r => r.ok ? String((await r.json()).source || '') : '').catch(() => ''));
  return previews.get(id)!;
}

// Resting a mouse on a thumbnail plays the first few seconds, muted. Touch screens keep the still image.
function Shot({ video, eager }: { video?: Video; eager?: boolean }) {
  const [broken, fail] = useState(false);
  const [clip, play] = useState('');
  const hover = useRef<{ timer?: number; over: boolean }>({ over: false });
  const stop = () => {
    hover.current.over = false;
    clearTimeout(hover.current.timer);
    play('');
  };
  useEffect(() => () => clearTimeout(hover.current.timer), []);
  return <span className="site-shot" onPointerEnter={e => {
    if (!video || e.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    hover.current.over = true;
    // A short pause, so sweeping across the grid does not request every video.
    hover.current.timer = window.setTimeout(async () => {
      const source = await previewOf(video.id);
      if (hover.current.over) play(source);
    }, 350);
  }} onPointerLeave={stop}>
    {video?.thumb && !broken && <img src={video.thumb} alt="" loading={eager ? 'eager' : 'lazy'} onError={() => fail(true)} />}
    {clip && <video src={clip} muted autoPlay playsInline onError={() => play('')} onTimeUpdate={e => {
      if (e.currentTarget.currentTime > 6) e.currentTarget.currentTime = 0;
    }} onEnded={e => void e.currentTarget.play()} />}
    <span className="site-play" aria-hidden="true"><Play /></span>
  </span>;
}

function Card({ video }: { video: Video }) {
  return <a className="site-card" href={video.url} target="_blank" rel="noreferrer">
    <Shot video={video} />
    <strong dir="auto">{video.title}</strong>
    <small>{video.published && new Date(video.published).toLocaleDateString()}{video.duration ? ' · ' + Math.round(video.duration) + 's' : ''}</small>
  </a>;
}

// `pool` runs oldest first; each reset steps on to the next 16 and wraps round at the end.
function Carousel({ pool }: { pool: Video[] }) {
  const [start, jump] = useState(0);
  const videos = pool.slice(start, start + 16);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  return <div className="site-old">
    <div className="site-old-head">
      <h2>Old vibes</h2>
      <p>Giggles from way back, worth another watch.</p>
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
      a11y={{ prevSlideMessage: 'Previous video', nextSlideMessage: 'Next video' }}
      navigation={{ prevEl: '.site-old-prev', nextEl: '.site-old-next' }}
    >
      {videos.map(v => <SwiperSlide key={v.id}><Card video={v} /></SwiperSlide>)}
    </Swiper>
    <div className="site-arrows">
      <button className="site-button site-old-prev" aria-label="Previous video"><ArrowLeft /></button>
      <button className="site-button site-old-next" aria-label="Next video"><ArrowRight /></button>
    </div>
    {pool.length > 16 && <button type="button" className="site-button site-reset" onClick={() => jump(start + 16 < pool.length ? start + 16 : 0)}><RotateCcw key={start} aria-hidden="true" />Reset: show another set</button>}
  </div>;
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

export default function Site() {
  const [view, show] = useState(section);
  const [feed, load] = useState<Feed>();
  const [error, warn] = useState('');
  const [query, search] = useState('');
  const [limit, more] = useState(24);
  const [sort, order] = useState({ filter: 'newest', turn: 0, mix: [] as Video[] });
  useEffect(() => {
    const change = () => {
      show(section());
      scrollTo(0, 0);
    };
    addEventListener('hashchange', change);
    fetch('/api/site').then(async r => {
      const body = await r.json();
      if (!r.ok) throw Error(body.error);
      load(body);
    }).catch(() => warn('Videos are not available right now. Please try again soon.'));
    return () => removeEventListener('hashchange', change);
  }, []);
  const name = feed?.name || 'Mini Giggles';
  useEffect(() => {
    document.title = name;
  }, [name]);
  const found = (sort.filter === 'surprise' ? sort.mix : arrange(feed?.videos || [], sort.filter)).filter(v => (v.title + ' ' + v.description).toLowerCase().includes(query.toLowerCase()));
  const shown = view === 'videos' ? found.slice(0, limit) : found.slice(0, 8);
  const latest = feed?.videos[0];
  // Oldest first, never repeating the eight under "Fresh giggles".
  const older = (feed?.videos || []).slice(8).reverse();
  const list = error ? <p role="alert">{error}</p> : !feed ? <div className="site-grid" role="status" aria-label="Loading videos">{[0, 1, 2, 3].map(i => <div className="site-blank" key={i} />)}</div> : !shown.length ? <p>{query ? 'No videos match “' + query + '”. Try another word.' : 'No videos here yet. Check back soon.'}</p> : <div className="site-grid site-pop-in" key={sort.filter + sort.turn}>{shown.map(v => <Card key={v.id} video={v} />)}</div>;
  const bar = <div className="site-filters" role="group" aria-label="Sort videos">
    {filters.map(({ id, label, Icon }) => <button key={id} type="button" className={'site-button ' + id} aria-pressed={sort.filter === id} onClick={() => {
      order({ filter: id, turn: sort.turn + 1, mix: id === 'surprise' ? shuffled(feed?.videos || []) : [] });
      more(24);
    }}><Icon aria-hidden="true" />{label}</button>)}
  </div>;
  return <div className="site">
    <header className="site-head">
      <a className="site-name" href="#"><span className="site-mark" aria-hidden="true"><Smile /></span>{name}</a>
      <nav aria-label="Main">{menu.map(([id, label]) => <a key={id} href={'#' + id} aria-current={view === id ? 'page' : undefined}>{label}</a>)}</nav>
      <a className="site-button hot site-follow" href={facebook} target="_blank" rel="noreferrer">Follow us<ArrowUpRight /></a>
    </header>
    <main>
      {view === '' && <>
        <Hero className="site-split">
            <div className="site-rise">
              <h1>Little videos.<br />Big giggles.</h1>
              <p>Short, funny AI-made videos from {name}.</p>
              <div className="site-actions">
                <a className="site-button hot" href={latest?.url || facebook} target="_blank" rel="noreferrer"><Play />{latest ? 'Watch the latest' : 'Watch on Facebook'}</a>
                <a className="site-button" href="#videos">All videos</a>
              </div>
            </div>
            <a className="site-tv" href={latest?.url || facebook} target="_blank" rel="noreferrer" aria-label={latest ? 'Watch ' + latest.title : 'Watch on Facebook'}>
              <Shot key={latest?.id} video={latest} eager />
            </a>
        </Hero>
        <div className="site-wrap">
          <h2>Fresh giggles</h2>
          {bar}
          {list}
          {found.length > 8 && <a className="site-button" href="#videos">See all {found.length} videos</a>}
        </div>
        {older.length > 0 && <Carousel pool={older} />}
      </>}
      {view === 'videos' && <>
        <Hero>
        <h1>All videos</h1>
        <p>Every giggle in one place. Search, sort and pick your next one.</p>
        <label className="site-search"><Search aria-hidden="true" /><input aria-label="Search videos" placeholder="Search videos" value={query} onChange={e => {
          search(e.target.value);
          more(24);
        }} /></label>
        </Hero>
        <div className="site-wrap">
        {bar}
        {list}
        {found.length > limit && <button className="site-button" onClick={() => more(limit + 24)}>Show more</button>}
        </div>
      </>}
      {view === 'about' && <>
        <Hero className="site-about">
          <div className="site-rise">
            <h1>About {name}</h1>
            <p>{name} shares short, funny AI-made videos that are good for a quick giggle.</p>
            <p>Every video opens on Facebook, where you can like, comment and share it.</p>
          </div>
          <div className="site-note">
            <h2>Never miss one</h2>
            <p>New videos land on our Facebook Page.</p>
            <div className="site-actions"><a className="site-button hot" href={facebook} target="_blank" rel="noreferrer">Follow on Facebook<ArrowUpRight /></a></div>
          </div>
        </Hero>
        <div className="site-band">
          <div className="site-wrap">
            <h2>What you’ll find</h2>
            <dl className="site-rows">
              <div><dt>Desi comedy</dt><dd>Jokes and comebacks in Urdu and Punjabi.</dd></div>
              <div><dt>Little characters</dt><dd>Cheeky kids, family moments and everyday mischief.</dd></div>
              <div><dt>Quick watches</dt><dd>Short clips you can enjoy in a spare minute.</dd></div>
            </dl>
          </div>
        </div>
        {latest && <div className="site-wrap">
          <h2>Start with these</h2>
          <div className="site-grid">{feed!.videos.slice(0, 4).map(v => <Card key={v.id} video={v} />)}</div>
          <a className="site-button" href="#videos">Browse all videos</a>
        </div>}
        <div className="site-wrap site-faq">
          <h2>Good to know</h2>
          <details><summary>Are the videos made with AI?</summary><p>Yes. Our videos are AI-made comedy, and the characters in them are not real people.</p></details>
          <details><summary>Where do the videos play?</summary><p>Pick any video here and it opens on Facebook.</p></details>
          <details><summary>How do I see new ones?</summary><p>Follow our <a href={facebook} target="_blank" rel="noreferrer">Facebook Page</a>. This site lists the videos we have posted there.</p></details>
        </div>
      </>}
    </main>
    <footer>
      <div className="site-foot">
        <div>
          <strong>{name}</strong>
          <p>Short, funny AI-made videos for a quick giggle.</p>
        </div>
        <nav aria-label="Explore">
          <h2>Explore</h2>
          {menu.map(([id, label]) => <a key={id} href={'#' + id}>{label}</a>)}
        </nav>
        <nav aria-label="Our Facebook Pages">
          <h2>Our Pages</h2>
          {(feed?.pages?.length ? feed.pages : [{ name, url: facebook }]).map(p => <a key={p.url} href={p.url} target="_blank" rel="noreferrer">{p.name}<ArrowUpRight /></a>)}
        </nav>
      </div>
      <small>© {new Date().getFullYear()} {name}</small>
    </footer>
  </div>;
}
