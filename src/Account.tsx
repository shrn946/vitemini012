import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Heart, LogIn, MailCheck, UserPlus } from 'lucide-react';
import { db } from './data';
import { useText } from './i18n';

// The verification link brings the visitor back to the front page, where Site opens their account.
const back = () => ({ emailRedirectTo: location.origin });

function Fields({ joining }: { joining: boolean }) {
  const t = useText();
  const [shown, reveal] = useState(false);
  return <>
    <label>{t('email')}<input required type="email" name="email" autoComplete="email" /></label>
    <label>{t('password')}
      <span className="site-secret">
        <input required type={shown ? 'text' : 'password'} name="password" minLength={8} autoComplete={joining ? 'new-password' : 'current-password'} />
        <button type="button" aria-pressed={shown} aria-label={t('showPassword')} onClick={() => reveal(!shown)}>{shown ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}</button>
      </span>
    </label>
  </>;
}

const read = (form: HTMLFormElement) => {
  const data = new FormData(form);
  return { email: String(data.get('email')), password: String(data.get('password')) };
};

// "Send the email again", for a link that never arrived or has expired.
function Resend({ email }: { email: string }) {
  const t = useText();
  const [state, set] = useState<'ready' | 'busy' | 'sent'>('ready');
  const [problem, say] = useState('');
  return <>
    <button type="button" className="site-button" disabled={state !== 'ready'} onClick={async () => {
      set('busy');
      say('');
      const { error } = await db.auth.resend({ type: 'signup', email, options: back() });
      if (error) say(error.message);
      set(error ? 'ready' : 'sent');
    }}>{t(state === 'sent' ? 'resent' : 'resend')}</button>
    {problem && <p role="alert">{problem}</p>}
  </>;
}

function Login() {
  const t = useText();
  const [busy, wait] = useState(false);
  const [problem, say] = useState('');
  const [unverified, hold] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const account = read(e.currentTarget);
    wait(true);
    say('');
    hold('');
    try {
      const { error } = await db.auth.signInWithPassword(account);
      if (error?.code === 'email_not_confirmed') hold(account.email);
      else if (error) say(error.message);
    } finally {
      wait(false);
    }
  }
  return <form className="site-form site-login" id="sign-in" onSubmit={submit}>
    <h2><LogIn aria-hidden="true" />{t('signIn')}</h2>
    <p>{t('welcomeBack')}</p>
    <Fields joining={false} />
    <button className="site-button hot" disabled={busy}>{t(busy ? 'wait' : 'signIn')}</button>
    <p role="alert">{unverified ? t('notConfirmed') : problem}</p>
    {unverified && <Resend email={unverified} />}
  </form>;
}

function Register() {
  const t = useText();
  const [busy, wait] = useState(false);
  const [problem, say] = useState('');
  const [sent, send] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const account = read(e.currentTarget);
    wait(true);
    say('');
    try {
      const { data, error } = await db.auth.signUp({ ...account, options: back() });
      if (error) say(error.message);
      // With email verification on there is no session yet: the link in the email creates it.
      else if (!data.session) send(account.email);
    } finally {
      wait(false);
    }
  }
  if (sent) return <div className="site-form site-join site-inbox" id="register" role="status">
    <h2><MailCheck aria-hidden="true" />{t('inboxTitle')}</h2>
    <p>{t('inboxText', { email: sent })}</p>
    <Resend email={sent} />
    <button type="button" className="site-link" onClick={() => send('')}>{t('otherEmail')}</button>
  </div>;
  return <form className="site-form site-join" id="register" onSubmit={submit}>
    <h2><UserPlus aria-hidden="true" />{t('createYours')}</h2>
    <p>{t('joinText')}</p>
    <Fields joining />
    <button className="site-button hot" disabled={busy}>{t(busy ? 'wait' : 'create')}</button>
    <p role="alert">{problem}</p>
  </form>;
}

// Sign-in and registration side by side. `#register` brings the second card into view on a phone.
export function SignIn({ joining }: { joining: boolean }) {
  const t = useText();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (joining && matchMedia('(max-width: 799px)').matches) box.current?.querySelector('#register')?.scrollIntoView();
  }, [joining]);
  return <div className={'site-door' + (joining ? ' joining' : '')} ref={box}>
    <Login />
    <Register />
    <ol className="site-steps">
      {(['step1', 'step2', 'step3'] as const).map((step, i) => <li key={step}><i aria-hidden="true">{i === 2 ? <Heart /> : i + 1}</i>{t(step)}</li>)}
    </ol>
  </div>;
}
