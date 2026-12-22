import { type Req, type Res, required, store, seal, open, graph } from '../server/core.js';
export default async function callback(req: Req, res: Res) {
  const home = required('APP_URL');
  let result = 'failed';
  try {
    const q = new URL(req.url!, home).searchParams,
      state = q.get('state')!,
      code = q.get('code')!;
    const {
      owner,
      expires
    } = open(state);
    if (!code || expires < Date.now() || !req.headers.cookie?.split('; ').includes('mg_state=' + state)) throw Error();
    const s = store(owner);
    const {
      data
    } = await s.db.from('facebook_connections').delete().eq('owner', owner).eq('id', 'oauth').eq('data->>state', state).select();
    if (!data?.length) throw Error();
    const creds = {
      client_id: required('META_APP_ID'),
      client_secret: required('META_APP_SECRET')
    };
    const short = await graph('oauth/access_token', '', {
      ...creds,
      code,
      redirect_uri: required('META_REDIRECT_URI')
    });
    const long = await graph('oauth/access_token', '', {
      ...creds,
      grant_type: 'fb_exchange_token',
      fb_exchange_token: short.access_token
    });
    const token = long.access_token,
      pages = [];
    let after = '';
    do {
      const page = await graph('me/accounts', token, {
        fields: 'id,name,access_token',
        limit: '100',
        ...(after ? {
          after
        } : {})
      });
      pages.push(...page.data);
      after = page.paging?.next && page.paging.cursors?.after;
    } while (after);
    const granted = (await graph('me/permissions', token)).data.filter((p: any) => p.status === 'granted').map((p: any) => p.permission);
    await s.put('facebook_connections', {
      secret: seal({
        pages,
        granted,
        expires: long.expires_in ? Date.now() + long.expires_in * 1000 : null
      })
    }, 'main');
    result = 'connected';
  } catch {/* Never return OAuth parameters or upstream messages. */}
  res.writeHead(303, {
    Location: home + '/?facebook=' + result,
    'Set-Cookie': 'mg_state=; Path=/api/callback; HttpOnly; Secure; SameSite=Lax; Max-Age=0',
    'Referrer-Policy': 'no-referrer'
  });
  res.end();
}
