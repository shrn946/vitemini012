import { useState, type FormEvent } from 'react';
import { useText } from './i18n';

// Addresses are stored now; sending mail (for example through Resend) is added later.
export default function Subscribe() {
  const [state, set] = useState<'idle' | 'busy' | 'done'>('idle');
  const [message, say] = useState('');
  const t = useText();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    set('busy');
    say('');
    try {
      const r = await fetch('/api/site', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: form.get('email'), website: form.get('website') })
      });
      const body = await r.json();
      if (!r.ok) throw Error(body.error);
      set('done');
      say('');
    } catch (error) {
      set('idle');
      say((error as Error).message || 'Sign-up did not work. Please try again.');
    }
  }
  return <section className="site-subscribe" id="subscribe" aria-labelledby="subscribe-title">
    <h2 id="subscribe-title">{t('emailTitle')}</h2>
    <p>{t('emailText')}</p>
    {state !== 'done' && <form onSubmit={submit}>
      <input required type="email" name="email" autoComplete="email" aria-label={t('yourEmail')} placeholder={t('yourEmail')} />
      {/* Hidden from people; bots that fill it are ignored. */}
      <input className="site-trap" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <button className="site-button hot" disabled={state === 'busy'}>{t(state === 'busy' ? 'adding' : 'subscribeShort')}</button>
    </form>}
    <p role="status">{state === 'done' ? t('onList') : message}</p>
  </section>;
}
