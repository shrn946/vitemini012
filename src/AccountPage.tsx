import { useState, type FormEvent, type ReactNode } from 'react';
import { Heart, Link, Mail, Search, Settings, Shuffle, Trash2, UserRound, Volume2, VolumeX } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { db } from './data';
import { useLikes } from './likes';
import { useSound } from './sound';
import { useText } from './i18n';

export type Liked = { id: string; title: string; url: string; published?: string; duration?: number };

const colours = ['#7c3aed', '#e0247a', '#0b6e64', '#c43a10', '#1d4fbf'];
const nameOf = (user: User) => String(user.user_metadata.name || user.email?.split('@')[0] || '');
const day = (value?: string) => value ? new Date(value).toLocaleDateString() : '—';

// The top of the account page: who is signed in and what they have collected.
export function AccountHeader({ user, videos }: { user: User; videos: Liked[] }) {
  const t = useText();
  const seconds = Math.round(videos.reduce((sum, v) => sum + (v.duration || 0), 0));
  return <>
    <div className="site-who">
      <span className="site-avatar" style={{ background: String(user.user_metadata.colour || colours[0]) }} aria-hidden="true">{nameOf(user).charAt(0).toUpperCase()}</span>
      <div>
        <h1 dir="auto">{t('hi', { name: nameOf(user) })}</h1>
        <p>{user.email} · {t('memberSince', { date: day(user.created_at) })}</p>
      </div>
    </div>
    <dl className="site-stats">
      <div><dt>{t('statLiked')}</dt><dd>{videos.length}</dd></div>
      <div><dt>{t('statTime')}</dt><dd>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</dd></div>
      <div><dt>{t('statLatest')}</dt><dd>{day(videos.map(v => v.published || '').sort().at(-1))}</dd></div>
    </dl>
  </>;
}

const orders = ['orderLiked', 'newest', 'shortest'] as const;

function Likes<V extends Liked>({ videos, ready, card }: { videos: V[]; ready: boolean; card: (video: V) => ReactNode }) {
  const t = useText();
  const { clear } = useLikes();
  const [query, search] = useState('');
  const [order, sort] = useState<typeof orders[number]>('orderLiked');
  const [asking, ask] = useState(false);
  const [copied, copy] = useState(false);
  if (!videos.length) return <div className="site-empty">
    <Heart aria-hidden="true" />
    <p>{t(ready ? 'nothingLiked' : 'loading')}</p>
    <a className="site-button hot" href="#videos">{t('findVideos')}</a>
  </div>;
  const found = videos.filter(v => v.title.toLowerCase().includes(query.trim().toLowerCase()));
  if (order === 'newest') found.sort((a, b) => String(b.published).localeCompare(String(a.published)));
  if (order === 'shortest') found.sort((a, b) => (a.duration || 0) - (b.duration || 0));
  return <>
    <div className="site-tools-row">
      <label className="site-search"><Search aria-hidden="true" /><input aria-label={t('search')} placeholder={t('search')} value={query} onChange={e => search(e.target.value)} /></label>
      <div className="site-chips" role="group" aria-label={t('sort')}>
        {orders.map(id => <button key={id} type="button" aria-pressed={order === id} onClick={() => sort(id)}>{t(id)}</button>)}
      </div>
    </div>
    <div className="site-actions">
      <button type="button" className="site-button" onClick={() => window.open(videos[Math.floor(Math.random() * videos.length)].url, '_blank', 'noopener')}><Shuffle aria-hidden="true" />{t('playRandom')}</button>
      <button type="button" className="site-button" onClick={() => void navigator.clipboard.writeText(videos.map(v => v.title + '\n' + v.url).join('\n\n')).then(() => copy(true))}><Link aria-hidden="true" />{t(copied ? 'copied' : 'copyLinks')}</button>
      {/* Removing everything takes a second press, because it cannot be undone. */}
      <button type="button" className={'site-button' + (asking ? ' hot' : '')} onBlur={() => ask(false)} onClick={() => {
        if (!asking) return ask(true);
        ask(false);
        void clear();
      }}><Trash2 aria-hidden="true" />{t(asking ? 'clearSure' : 'clearAll')}</button>
    </div>
    <div className="site-grid">{found.map(card)}</div>
    {!found.length && <p>{t('noMatch')}</p>}
  </>;
}

function ProfileForm({ user }: { user: User }) {
  const t = useText();
  const [colour, paint] = useState(String(user.user_metadata.colour || colours[0]));
  const [busy, wait] = useState(false);
  const [message, say] = useState('');
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get('name')).trim();
    wait(true);
    const { error } = await db.auth.updateUser({ data: { name, colour } });
    say(error ? error.message : t('saved'));
    wait(false);
  }
  return <div className="site-panels">
    <form className="site-panel" onSubmit={save} onChange={() => say('')}>
      <h2>{t('yourDetails')}</h2>
      <label>{t('displayName')}<input name="name" maxLength={40} defaultValue={nameOf(user)} autoComplete="nickname" /></label>
      <fieldset>
        <legend>{t('avatarColour')}</legend>
        {colours.map((value, i) => <button key={value} type="button" style={{ background: value }} aria-label={t('avatarColour') + ' ' + (i + 1)} aria-pressed={colour === value} onClick={() => {
          paint(value);
          say('');
        }} />)}
      </fieldset>
      <button className="site-button hot" disabled={busy}>{t(busy ? 'wait' : 'save')}</button>
      <p role="status">{message}</p>
    </form>
    <div className="site-panel">
      <h2>{t('aboutAccount')}</h2>
      <dl className="site-facts">
        <div><dt>{t('email')}</dt><dd>{user.email}</dd></div>
        <div><dt>{t('joined')}</dt><dd>{day(user.created_at)}</dd></div>
        <div><dt>{t('lastSignIn')}</dt><dd>{day(user.last_sign_in_at)}</dd></div>
        <div><dt>{t('emailStatus')}</dt><dd>{t(user.email_confirmed_at ? 'isVerified' : 'notVerified')}</dd></div>
      </dl>
    </div>
  </div>;
}

function Options({ user, language }: { user: User; language: ReactNode }) {
  const t = useText();
  const [sound, flip] = useSound();
  const [busy, wait] = useState(false);
  const [message, say] = useState('');
  const [news, told] = useState('');
  async function change(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const password = String(new FormData(form).get('password'));
    wait(true);
    const { error } = await db.auth.updateUser({ password });
    say(error ? error.message : t('passwordChanged'));
    if (!error) form.reset();
    wait(false);
  }
  async function subscribe() {
    told(t('adding'));
    const r = await fetch('/api/site', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: user.email, website: '' }) }).catch(() => null);
    told(t(r?.ok ? 'onList' : 'signUpFailed'));
  }
  return <div className="site-panels">
    <div className="site-panel">
      <h2>{t('preferences')}</h2>
      <button type="button" className="site-button" aria-pressed={sound} onClick={flip}>{sound ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}{t(sound ? 'soundOn' : 'soundOff')}</button>
      <div className="site-line"><span>{t('language')}</span>{language}</div>
      <button type="button" className="site-button" onClick={() => void subscribe()}><Mail aria-hidden="true" />{t('emailMe')}</button>
      <p role="status">{news}</p>
    </div>
    <form className="site-panel" onSubmit={change}>
      <h2>{t('changePassword')}</h2>
      <label>{t('newPassword')}<input required type="password" name="password" minLength={8} autoComplete="new-password" /></label>
      <button className="site-button hot" disabled={busy}>{t(busy ? 'wait' : 'changePassword')}</button>
      <p role="status">{message}</p>
    </form>
    <div className="site-panel">
      <h2>{t('session')}</h2>
      {user.app_metadata.role === 'admin' && <a className="site-button" href="/login">{t('openAdmin')}</a>}
      <button type="button" className="site-button" onClick={() => void db.auth.signOut({ scope: 'local' })}>{t('signOut')}</button>
      <button type="button" className="site-button" onClick={() => void db.auth.signOut()}>{t('signOutAll')}</button>
    </div>
  </div>;
}

const tabs = [['likes', 'myLikes', Heart], ['profile', 'profile', UserRound], ['settings', 'settings', Settings]] as const;

export function Dashboard<V extends Liked>({ user, videos, ready, card, language }: { user: User; videos: V[]; ready: boolean; card: (video: V) => ReactNode; language: ReactNode }) {
  const t = useText();
  const [tab, open] = useState<typeof tabs[number][0]>('likes');
  return <>
    <div className="site-tabs" role="group" aria-label={t('account')}>
      {tabs.map(([id, label, Icon]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => open(id)}><Icon aria-hidden="true" />{t(label)}</button>)}
    </div>
    {tab === 'likes' ? <Likes videos={videos} ready={ready} card={card} /> : tab === 'profile' ? <ProfileForm user={user} /> : <Options user={user} language={language} />}
  </>;
}
