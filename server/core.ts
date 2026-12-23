import { createClient } from '@supabase/supabase-js';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
export const env = process.env;
export function required(name: string) {
  const v = env[name];
  if (!v) throw Error('Configure ' + name);
  return v;
}
export function admin() {
  return createClient(required('VITE_SUPABASE_URL'), required('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });
}
export type Req = IncomingMessage & {
  body: any;
};
export type Res = ServerResponse;
export function send(res: Res, value: unknown, status = 200) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(value));
}
export function fail(res: Res, e: unknown) {
  // The browser gets a safe summary; the cause stays in the server log.
  console.error(e);
  const message = e instanceof Error && /^(Configure |Meta |AI |Invalid |Missing |Cannot |Queue |Already |Protected |Verify |Storage |No |Daily |Publishing |Database )/.test(e.message) ? e.message : 'Request failed. Check server configuration and permissions.';
  send(res, {
    error: message
  }, 400);
}
export function store(owner: string) {
  const db = admin();
  async function get(t: string, id = 'main') {
    const {
      data,
      error
    } = await db.from(t).select('*').eq('owner', owner).eq('id', id).maybeSingle();
    if (error) throw Error('Database read failed');
    return data;
  }
  async function put(t: string, data: any, id = crypto.randomUUID() as string, extra: object = {}) {
    const {
      error
    } = await db.from(t).upsert({
      owner,
      id,
      data,
      ...extra
    });
    if (error) throw Error('Database write failed');
  }
  return {
    db,
    owner,
    get,
    put
  };
}
export type Store = ReturnType<typeof store>;
function key() {
  const k = Buffer.from(required('TOKEN_ENCRYPTION_KEY'), 'base64');
  if (k.length !== 32) throw Error('Configure TOKEN_ENCRYPTION_KEY as 32 base64-encoded bytes');
  return k;
}
export function seal(obj: object) {
  const iv = randomBytes(12),
    c = createCipheriv('aes-256-gcm', key(), iv);
  return Buffer.concat([iv, c.update(JSON.stringify(obj)), c.final(), c.getAuthTag()]).toString('base64url');
}
export function open(s: string) {
  const b = Buffer.from(s, 'base64url'),
    d = createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(-16));
  return JSON.parse(Buffer.concat([d.update(b.subarray(12, -16)), d.final()]).toString());
}
export function writes() {
  if (env.ENABLE_META_WRITES !== 'true' || env.VERCEL_ENV === 'preview') throw Error('Publishing and edits disabled on this server');
}
export async function graph(path: string, token: string, params: Record<string, string> = {}, method = 'GET', attempt = 0): Promise<any> {
  const base = 'https://graph.facebook.com/' + required('META_GRAPH_API_VERSION') + '/' + path;
  const form = new URLSearchParams(params);
  const r = await fetch(base + (method === 'GET' ? '?' + form : ''), {
    method,
    headers: token ? {
      Authorization: 'Bearer ' + token
    } : {},
    body: method === 'GET' ? undefined : form,
    signal: AbortSignal.timeout(12000)
  });
  const j = await r.json();
  if (r.ok && !j.error) return j;
  const limited = r.status === 429 || [4, 17, 32, 613, 80001].includes(j.error?.code);
  if (method === 'GET' && attempt < 2 && (limited || r.status >= 500 || j.error?.is_transient)) {
    await new Promise(resolve => setTimeout(resolve, Math.min(5000, Number(r.headers.get('retry-after')) * 1000 || 600 * 2 ** attempt)));
    return graph(path, token, params, method, attempt + 1);
  }
  throw Error(limited ? 'Meta rate limit reached. Resume later.' : 'Meta request rejected (' + (j.error?.code || r.status) + '). Check Page permissions and API version.');
}
// True only when Facebook clearly said no. After a timeout or a Facebook fault the post may still exist.
export const refused = (e: unknown) => String(e).includes('Meta ') && !/\((1|2|5\d\d)\)/.test(String(e));
// facebook.com/theminigiggles: the Page in use until another one is picked, so reconnecting never leaves none.
export const defaultPage = '1232977429899614';
export function reveal(secret: string) {
  const c = open(secret);
  const has = (id: string) => c.pages?.some((p: { id: string }) => p.id === id);
  return has(c.selected) || !has(defaultPage) ? c : { ...c, selected: defaultPage };
}
export async function connection(s: Store) {
  const row = await s.get('facebook_connections');
  if (!row?.data.secret) throw Error('Missing Facebook connection');
  return reveal(row.data.secret);
}
export async function active(s: Store) {
  const c = await connection(s);
  const page = c.pages.find((p: any) => p.id === c.selected);
  if (!page) throw Error('Missing Facebook Page selection');
  return page as {
    id: string;
    access_token: string;
    name: string;
  };
}
