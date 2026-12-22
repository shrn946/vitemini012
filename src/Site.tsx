import { useEffect, useState } from 'react';
import { ArrowUpRight, Play, Search } from 'lucide-react';
import './site.css';

type Video = { id: string; title: string; description: string; url: string; thumb?: string; published?: string; duration?: number };
type Feed = { name: string; videos: Video[] };
const menu = [['', 'Home'], ['videos', 'Videos'], ['about', 'About']];
const section = () => menu.some(([id]) => id === location.hash.slice(1)) ? location.hash.slice(1) : '';

const facebook = 'https://www.facebook.com/theminigiggles';

function Shot({ video, eager }: { video?: Video; eager?: boolean }) {
  const [broken, fail] = useState(false);
  return <span className="site-shot">
    {video?.thumb && !broken && <img src={video.thumb} alt="" loading={eager ? 'eager' : 'lazy'} onError={() => fail(true)} />}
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

export default function Site() {
  const [view, show] = useState(section);
  const [feed, load] = useState<Feed>();
  const [error, warn] = useState('');
  const [query, search] = useState('');
  const [limit, more] = useState(24);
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
  const found = (feed?.videos || []).filter(v => (v.title + ' ' + v.description).toLowerCase().includes(query.toLowerCase()));
  const shown = view === 'videos' ? found.slice(0, limit) : found.slice(0, 8);
  const latest = feed?.videos[0];
  const list = error ? <p role="alert">{error}</p> : !feed ? <div className="site-grid" role="status" aria-label="Loading videos">{[0, 1, 2, 3].map(i => <div className="site-blank" key={i} />)}</div> : !shown.length ? <p>{query ? 'No videos match “' + query + '”. Try another word.' : 'No videos here yet. Check back soon.'}</p> : <div className="site-grid">{shown.map(v => <Card key={v.id} video={v} />)}</div>;
  return <div className="site">
    <header className="site-head">
      <a className="site-name" href="#">{name}</a>
      <nav aria-label="Main">{menu.map(([id, label]) => <a key={id} href={'#' + id} aria-current={view === id ? 'page' : undefined}>{label}</a>)}<a className="site-login" href="/login">Login</a></nav>
    </header>
    <main>
      {view === '' && <>
        <div className="site-hero">
          <div className="site-wrap">
            <div>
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
          </div>
        </div>
        <svg className="site-wave" style={{ width: '100%', height: 48 }} viewBox="0 0 1200 48" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H1200V18Q1050 54 900 24T600 24T300 24T0 24Z" /></svg>
        <div className="site-wrap">
          <h2>Fresh giggles</h2>
          {list}
          {found.length > 8 && <a className="site-button" href="#videos">See all {found.length} videos</a>}
        </div>
      </>}
      {view === 'videos' && <div className="site-wrap">
        <h1>All videos</h1>
        <label className="site-search"><Search aria-hidden="true" /><input aria-label="Search videos" placeholder="Search videos" value={query} onChange={e => {
          search(e.target.value);
          more(24);
        }} /></label>
        {list}
        {found.length > limit && <button className="site-button" onClick={() => more(limit + 24)}>Show more</button>}
      </div>}
      {view === 'about' && <div className="site-wrap site-about">
        <div>
          <h1>About {name}</h1>
          <p>{name} shares short, funny AI-made videos that are good for a quick giggle.</p>
          <p>Every video opens on Facebook, where you can like, comment and share it.</p>
        </div>
        <div className="site-note">
          <h2>Never miss one</h2>
          <p>New videos land on our Facebook Page.</p>
          <div className="site-actions"><a className="site-button hot" href={facebook} target="_blank" rel="noreferrer">Follow on Facebook<ArrowUpRight /></a></div>
        </div>
      </div>}
    </main>
    <footer>© {new Date().getFullYear()} {name}</footer>
  </div>;
}
