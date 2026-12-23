import { createContext, useContext, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { db } from './data';

// Until 003_visitors.sql has been run there is no likes table, so likes are kept in this browser.
const noTable = (error: { code?: string } | null) => error?.code === 'PGRST205' || error?.code === '42P01';
const slot = (user: User) => 'site-likes-' + user.id;
const local = (user: User): string[] => JSON.parse(localStorage.getItem(slot(user)) || '[]');

export function useVisitor() {
  const [user, set] = useState<User | null>(null);
  const [liked, keep] = useState<string[]>([]);
  useEffect(() => {
    const { data } = db.auth.onAuthStateChange((_, session) => set(session?.user || null));
    return () => data.subscription.unsubscribe();
  }, []);
  const id = user?.id;
  useEffect(() => {
    let current = true;
    keep([]);
    if (user) void db.from('site_likes').select('post_id').order('created_at', { ascending: false }).then(({ data, error }) => {
      if (!current) return;
      if (noTable(error)) keep(local(user));
      else if (data) keep(data.map(r => r.post_id as string));
    });
    return () => {
      current = false;
    };
    // Only a change of account reloads the list, not an edit to the profile.
  }, [id]);
  // A change that cannot be saved is undone on screen.
  async function change(next: string[], write: () => PromiseLike<{ error: { code?: string } | null }>) {
    if (!user) return;
    const before = liked;
    keep(next);
    const { error } = await write();
    if (noTable(error)) localStorage.setItem(slot(user), JSON.stringify(next));
    else if (error) keep(before);
  }
  async function toggle(post: string) {
    if (!user) {
      location.href = '/#account';
      return;
    }
    const had = liked.includes(post);
    await change(had ? liked.filter(v => v !== post) : [post, ...liked], () => had ? db.from('site_likes').delete().eq('post_id', post) : db.from('site_likes').insert({ post_id: post }));
  }
  const clear = () => change([], () => db.from('site_likes').delete().eq('user_id', user!.id));
  return { user, liked, toggle, clear };
}

export const Visitor = createContext<ReturnType<typeof useVisitor>>({ user: null, liked: [], toggle: async () => {}, clear: async () => {} });
export const useLikes = () => useContext(Visitor);
