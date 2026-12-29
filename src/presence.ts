import { useEffect, useRef, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { configured } from './data';

// Its own client, without anyone's sign-in: every page joins the same way, and nothing about the visitor is sent.
const live = configured ? createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'site-live' } }) : null;
// Pages opened while working on the code are not counted among the live visitors.
const room = import.meta.env.DEV ? 'site-visitors-dev' : 'site-visitors';

// Every page that is on screen is counted, except the admin's. Returns how many there are now.
export function useLiveVisitors(admin: boolean) {
  const [count, set] = useState<number>();
  const isAdmin = useRef(admin);
  const update = useRef(() => {});
  useEffect(() => {
    if (!live) return;
    const channel = live.channel(room, { config: { presence: { key: Math.random().toString(36).slice(2) } } });
    let joined = false;
    update.current = () => {
      if (joined) void (isAdmin.current || document.hidden ? channel.untrack() : channel.track({}));
    };
    const changed = () => update.current();
    channel.on('presence', { event: 'sync' }, () => set(Object.keys(channel.presenceState()).length)).subscribe(status => {
      joined = status === 'SUBSCRIBED';
      if (!joined) set(undefined);
      changed();
    });
    document.addEventListener('visibilitychange', changed);
    return () => {
      document.removeEventListener('visibilitychange', changed);
      void live.removeChannel(channel);
    };
  }, []);
  useEffect(() => {
    isAdmin.current = admin;
    update.current();
  }, [admin]);
  return count;
}
