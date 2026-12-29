import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { useState, useEffect, lazy, Suspense } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { call, configured, db, client } from './data';
import { Brand, usePref } from './ui';
import { Button } from './components/ui/button';
import type { User } from '@supabase/supabase-js';
import { Moon, Sun, ShieldCheck } from 'lucide-react';
import './style.css';
const App = lazy(() => import('./App'));
const Site = lazy(() => import('./Site'));
function Gate() {
  const [user, set] = useState<User | null>(),
    [error, warn] = useState(''),
    [pending, busy] = useState(false);
  const [dark, toggle] = usePref('dark', false);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);
  useEffect(() => {
    if (!configured) return;
    const {
      data
    } = db.auth.onAuthStateChange((_, session) => {
      if (!session) client.clear();
      set(session?.user || null);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  const [operator, check] = useState<boolean>();
  const id = user?.id;
  useEffect(() => {
    check(undefined);
    // If the check itself fails, show the app: the server still refuses anyone who is not the operator.
    if (id) void call('whoami').then(r => r.admin, () => true).then(admin => {
      if (admin) check(true);
      else location.replace('/account');
    });
  }, [id]);
  const theme = <button aria-label="Toggle theme" onClick={() => toggle(!dark)}>{dark ? <Sun /> : <Moon />}</button>;
  const loader = <div className="skeleton" role="status">Opening workspace…</div>;
  if (user && !operator) return loader;
  if (user) return <Suspense fallback={loader}><App key={user.id} owner={user.id} email={user.email || ''} theme={theme} /></Suspense>;
  return <main className="gate"><section>
      <div className="row between">
        <Brand />{theme}</div>
 {!configured ? <>
        <h1>Set up your workspace</h1>
        <p>Connect Supabase to open your private video library.</p>
 <ol>
          <li>Run the SQL migration in your Supabase project.</li>
          <li>Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in the environment.</li>
          <li>Restart the app and sign in with a Supabase account.</li>
        </ol>
        <p>Follow the setup guide in README.md. Keep service keys on the server.</p>
      </> : user === undefined ? loader : <form onSubmit={async e => {
        e.preventDefault();
        busy(true);
        const f = new FormData(e.currentTarget);
        try {
          const {
            error
          } = await db.auth.signInWithPassword({
            email: String(f.get('email')),
            password: String(f.get('password'))
          });
          if (error) warn(error.message);
        } finally {
          busy(false);
        }
      }}>
        <h1>Welcome back</h1>
        <p>Sign in to manage your videos.</p>
        <label>Email<input required type="email" name="email" autoComplete="email" />
        </label>
        <label>Password<input required type="password" name="password" autoComplete="current-password" />
        </label>
        <Button disabled={pending} className="w-full">{pending ? 'Signing in…' : 'Sign in'}</Button>
        <p role="alert">{error}</p>
      </form>}
 <p><a href="/">Back to the site</a></p>
      <small className="row">
        <ShieldCheck />Original files stay on your PC until you choose to upload.</small>
    </section></main>;
}
// The public site is the front page. The private app lives at /login; Facebook returns to /?facebook=….
const admin = /^\/login(\/|$)/.test(location.pathname) || new URLSearchParams(location.search).has('facebook');
if (admin) document.title = 'MiniGiggles Video Manager';
const root = document.getElementById('root')!;
// The home page and every video, topic or story page arrive ready to read. It stays on screen until the full site can take its place.
const plain = document.getElementById('plain');
if (admin) plain?.remove();
if (plain && !admin) document.documentElement.classList.add('arrived');
if (plain && !admin) void import('./Site').then(({ default: Full }) => {
  flushSync(() => createRoot(root).render(<Full />));
  plain.remove();
});
else createRoot(root).render(admin ? <QueryClientProvider client={client}><Gate /></QueryClientProvider> : <Suspense fallback={null}><Site /></Suspense>);
