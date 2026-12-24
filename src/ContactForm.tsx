import { useEffect, useState, type FormEvent } from 'react';
import { initBotId } from 'botid/client/core';
import { ShieldCheck } from 'lucide-react';
import { count } from './analytics';
import { t } from './words';

const topics = ['A question', 'Something does not work', 'An idea for a video or a story', 'My account or your emails', 'Using your videos, stories or pictures', 'Working together', 'Something else'];

// Vercel's invisible bot check adds its proof to this one request. It only works on the live site.
let guarded = false;
function guard() {
  if (guarded) return;
  guarded = true;
  initBotId({ protect: [{ path: '/api/contact', method: 'POST' }] });
}
// The check must never leave the button on Sending… forever.
const late = () => new Promise<never>((_, no) => setTimeout(no, 30000));

// Sends to our inbox through api/contact.ts. The text stays in the form when sending fails.
export default function ContactForm() {
  const [state, set] = useState<'idle' | 'busy' | 'done'>('idle');
  const [message, say] = useState('');
  useEffect(guard, []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    set('busy');
    say('');
    try {
      const r = await Promise.race([late(), fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fields) })]);
      const body = await r.json().catch(() => ({}));
      if (!r.ok || !body.ok) {
        set('idle');
        return say(body.error || t('contactFailed'));
      }
      set('done');
      count('contact', {});
    } catch {
      set('idle');
      say(t('contactFailed'));
    }
  }
  if (state === 'done') return <div className="site-form site-write" role="status">
    <h2>{t('contactSent')}</h2>
    <p>{t('contactSentText')}</p>
    <button type="button" className="site-button" onClick={() => set('idle')}>{t('contactAgain')}</button>
  </div>;
  return <form className="site-form site-write" onSubmit={submit} aria-labelledby="write-title">
    <h2 id="write-title">{t('contactForm')}</h2>
    <label>{t('contactName')}<input required name="name" maxLength={80} autoComplete="name" dir="auto" /></label>
    <label>{t('yourEmail')}<input required type="email" name="email" maxLength={254} autoComplete="email" /></label>
    <label className="wide">{t('contactAbout')}<select name="topic">{topics.map(x => <option key={x}>{x}</option>)}</select></label>
    <label className="wide">{t('contactMessage')}<textarea required name="message" rows={6} maxLength={4000} dir="auto" /></label>
    {/* Hidden from people; bots that fill it are ignored. */}
    <input className="site-trap" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
    <button className="site-button hot" disabled={state === 'busy'}>{t(state === 'busy' ? 'contactSending' : 'contactSend')}</button>
    <p className="wide" role="alert">{message}</p>
    <p className="wide site-guard"><ShieldCheck aria-hidden="true" />{t('contactGuard')}</p>
  </form>;
}
