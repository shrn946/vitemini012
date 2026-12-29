import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { t } from './words';

type Film = { id: string; title: string; thumb?: string; url: string; page?: string };

// Made-up cartoon friends of MiniGiggles. The card says so, so nobody takes them for real visitors.
const friends = [['Guddu', '👦'], ['Ayesha', '👧'], ['Chintu', '🧒'], ['Pinky', '👧'], ['Bilal', '👦'], ['Priya', '👧']];
const first = 60000, between = 120000, shownFor = 12000, atMost = 3;
const any = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
const saved = () => Number(sessionStorage.getItem('site-picks') || 0);

type Note = { video: Film; friend?: string[] };

// A small card that suggests a video now and then: a friend's pick and a trending video in turn.
// `trending` and `popular` come from real Facebook views. `wait` is true while something else needs the corner.
export default function Picks({ trending, popular, wait }: { trending: Film[]; popular: Film[]; wait: boolean }) {
  const [note, show] = useState<Note>();
  const now = useRef({ trending, popular, wait });
  now.current = { trending, popular, wait };
  const seen = useRef(new Set<string>());
  const held = useRef(false);
  const ready = trending.length + popular.length > 0;
  useEffect(() => {
    if (!ready) return;
    let timer = 0;
    const next = () => {
      const count = saved();
      if (count >= atMost) return;
      const { trending, popular, wait } = now.current;
      const busy = wait || document.hidden || [...document.querySelectorAll('video')].some(v => !v.paused && !v.muted);
      // Turn about: a friend, then what is trending. Without trending videos it is always a friend.
      const hot = count % 2 === 1 && trending.length > 0;
      const from = (hot ? trending : [...popular, ...trending]).filter(v => !seen.current.has(v.id) && !(v.page && v.page === location.pathname));
      if (busy || !from.length) {
        timer = window.setTimeout(next, 15000);
        return;
      }
      const video = any(from);
      seen.current.add(video.id);
      sessionStorage.setItem('site-picks', String(count + 1));
      show({ video, friend: hot ? undefined : any(friends) });
      timer = window.setTimeout(next, between);
    };
    timer = window.setTimeout(next, saved() ? between : first);
    return () => clearTimeout(timer);
  }, [ready]);
  // It leaves by itself, but not while someone is pointing at it or has moved to it with the keyboard.
  useEffect(() => {
    if (!note) return;
    const leave = () => held.current ? timer = window.setTimeout(leave, 3000) : show(undefined);
    let timer = window.setTimeout(leave, shownFor);
    return () => clearTimeout(timer);
  }, [note]);
  const hold = (value: boolean) => () => { held.current = value; };
  if (!note || wait) return null;
  const { video, friend } = note;
  return <div className="site-pick" role="status" onPointerEnter={hold(true)} onPointerLeave={hold(false)} onFocus={hold(true)} onBlur={hold(false)}>
    <a href={video.page || video.url} {...(video.page ? {} : { target: '_blank', rel: 'noreferrer' })} onClick={() => show(undefined)}>
      <span className="site-face" aria-hidden="true">{friend ? friend[1] : '🔥'}</span>
      <span>
        <strong>{friend ? t('pickTitle', { name: friend[0] }) : t('trendingNow')}</strong>
        <span className="site-pick-video">{video.title}</span>
        <small>{t(friend ? 'pickNote' : 'trendingNote')}</small>
      </span>
      {video.thumb && <img src={video.thumb} alt="" />}
    </a>
    <button type="button" aria-label={t('stopPicks')} title={t('stopPicks')} onClick={() => {
      sessionStorage.setItem('site-picks', String(atMost));
      held.current = false;
      show(undefined);
    }}><X aria-hidden="true" /></button>
  </div>;
}
