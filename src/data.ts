import { createClient } from '@supabase/supabase-js';
import { useQuery, QueryClient } from '@tanstack/react-query';
const {
  VITE_SUPABASE_URL: url,
  VITE_SUPABASE_ANON_KEY: key
} = import.meta.env;
export const configured = !!(url?.startsWith('https://') && key);
// What the page was opened with, read before Supabase clears its sign-in details from the address.
export const arrival = new URLSearchParams(globalThis.location?.hash.slice(1) || '');
export const db = createClient(configured ? url : 'https://unset.supabase.co', key || 'unset');
export const client = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30000
    }
  }
});
export type Row = {
  id: string;
  created_at: string;
  data: Record<string, any>;
  state?: string;
  due?: string;
};
export async function rows(table: string) {
  const result: Row[] = [];
  for (;;) {
    const {
      data,
      error
    } = await db.from(table).select('*').order('id').range(result.length, result.length + 499);
    if (error) throw error;
    result.push(...data);
    if (data.length < 500) return result;
  }
}
export function useRows(table: string) {
  return useQuery({
    queryKey: [table],
    queryFn: () => rows(table),
    refetchInterval: table === 'upload_queue' ? 30000 : false
  });
}
export async function save(table: string, id: string, data: object, append = false) {
  const q = db.from(table);
  const {
    error
  } = await (append ? q.insert({
    id,
    data
  }) : q.upsert({
    id,
    data
  }));
  if (error) throw error;
}
export async function remove(table: string, id: string) {
  const {
    error
  } = await db.from(table).delete().eq('id', id);
  if (error) throw error;
}
export async function call(action: string, payload: object = {}) {
  const send = async () => {
    const token = (await db.auth.getSession()).data.session?.access_token;
    return fetch('/api/manage', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        action,
        ...payload
      })
    });
  };
  let r = await send();
  // A rejected token is usually just stale: renew it once before giving up.
  if (r.status === 401 && !(await db.auth.refreshSession()).error) r = await send();
  if (r.status === 401) throw Error('Your sign-in was not accepted. Sign out, then sign in again.');
  if (!r.headers.get('content-type')?.includes('application/json')) throw Error('Server functions unavailable. Start vercel dev or check deployment.');
  const data = await r.json();
  if (!r.ok) throw Error(data.error || 'Request failed');
  return data;
}
