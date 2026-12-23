import { useState } from 'react';
import { call, db, save } from './data';
import { Badge } from './components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import { Button } from './components/ui/button';
import type { Clip, Settings as Config } from './match';
import SiteMap from './SiteMap';
import { host } from '../server/seo';
import type { Run } from './ui';
const tabs = ['General', 'Facebook Integration', 'AI Providers', 'Local Folder Settings', 'Matching Sensitivity', 'Performance Rules', 'Upload Settings', 'Scheduling', 'Notifications', 'Storage Management', 'Security', 'Google & SEO'];
const ownDomain = () => /(^|\.)vercel\.app$/.test(location.hostname) ? '' : host(location.hostname).replace(/^www\./, '');
const keys: (keyof Config)[][] = [['language', 'zone'], [], ['provider', 'model'], ['subfolders'], ['high', 'possible', 'review'], ['protect', 'keep', 'improve', 'edit', 'days'], ['limit'], ['slots'], ['notifications'], ['thumbs'], [], ['domain', 'siteTitle', 'siteAbout', 'seo']];
const labels = {
  language: 'Metadata language',
  zone: 'Time zone',
  provider: 'AI provider',
  model: 'Model ID',
  subfolders: 'Include subfolders',
  high: 'High confidence (%)',
  possible: 'Possible match (%)',
  review: 'Manual review (%)',
  protect: 'Protect above',
  keep: 'Keep from',
  improve: 'Improve SEO from',
  edit: 'Review from',
  days: 'Minimum age in days',
  limit: 'Rolling 24-hour limit',
  slots: 'Time slots, comma separated',
  notifications: 'Show notification count',
  thumbs: 'Save compressed thumbnails',
  domain: 'Your domain, for example theminigiggles.com',
  siteTitle: 'Home page title on Google',
  siteAbout: 'Home page description on Google',
  seo: 'Turn on a Google page for every video'
};
// Kept apart from Reconnect: Facebook refuses the login until this permission is added in the Meta app.
export function AllowComments({ run }: { run: Run }) {
  return <button onClick={() => run(async () => {
    location.assign((await call('connect', { comments: true })).url);
  })}>Allow commenting</button>;
}
export function Connection({
  status,
  run
}: {
  status: any;
  run: Run;
}) {
  return <div className="stack">
    <a href="https://www.facebook.com/theminigiggles" target="_blank" rel="noreferrer">facebook.com/theminigiggles ↗</a>
 {!status && <p role="status">Facebook status has not loaded. Refresh the page; if it still fails, sign out and sign in again.</p>}
 {status?.pages && <>
      <select aria-label="Page" value={status.selected || ''} onChange={e => run(() => call('select', {
        id: e.target.value
      }))}>
        <option value="">Select Page</option>{status.pages.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
 <small>User token expiry · {status.expires ? new Date(status.expires).toLocaleString() : 'Unknown'}
</small>
      <details><summary>Permissions granted ({status.granted.length})</summary><small>{status.granted.join(', ')}</small></details>
    </>}
 <div className="row">
      <Button onClick={() => run(async () => {
        location.assign((await call('connect')).url);
      })}>{status?.pages ? 'Reconnect' : 'Connect Facebook account'}</Button>
 {status?.pages && <>
        <button onClick={() => run(() => call('test'), 'Connection verified')}>Test connection</button>
        {!status.granted.includes('pages_manage_engagement') && <AllowComments run={run} />}
        <button onClick={() => window.open('https://www.facebook.com/settings?tab=business_tools', '_blank', 'noopener,noreferrer')}>Edit Page access ↗</button>
      </>}
      <button onClick={() => confirm('Remove stored Facebook credentials? The public site stops showing videos until you reconnect.') && run(() => call('disconnect'))}>Disconnect</button>
    </div>
  </div>;
}
export default function Settings({
  config,
  posts,
  status,
  run
}: {
  config: Config;
  posts: Clip[];
  status: any;
  run: Run;
}) {
  const [tab, set] = useState(0),
    [c, change] = useState(config);
  return <section>
    <Tabs orientation="vertical" value={String(tab)} onValueChange={v => set(+v)}>
    <TabsList aria-label="Settings">{tabs.map((t, i) => <TabsTrigger key={t} value={String(i)}>{t}</TabsTrigger>)}</TabsList>
    <TabsContent value={String(tab)}>
    <h2>{tabs[tab]}</h2>
 {tab === 1 && <Connection status={status} run={run} />}
 {tab === 2 && <p>Urdu and Pakistani Punjabi audio uses Gemini directly or OpenAI transcription for Claude and OpenAI. Review all generated text.</p>}
 {tab === 4 && <p>Heuristic scores require calibration against your own clips. Only confirmation creates a link.</p>}
 {tab === 9 && <p>Staged files are removed after verified publication or cancellation. Review failed jobs before removing their files.</p>}
 {tab === 10 && <button onClick={() => run(async () => {
      const {
        error
      } = await db.auth.signOut();
      if (error) throw error;
    })}>Sign out of all sessions</button>}
 {tab === 11 && <>
      <p><Badge tone={config.seo && host(config.domain) ? 'good' : 'muted'}>{config.seo && host(config.domain) ? 'On' : 'Off'}</Badge></p>
      <p>When this is on, every video gets its own page on your site, with its title, cover and player, and Google gets a list of them all. Cards on the website then open these pages instead of Facebook.</p>
      <p>Keep it off until you own a domain. Changing the address of every page later makes Google start again.</p>
      <ol>
        <li>Buy the domain and add it to this project in Vercel, under Settings, Domains.</li>
        <li>Type it below, turn this on and save.</li>
        <li>Add the domain in Google Search Console and submit <code>{'https://' + (host(c.domain) || 'your-domain.com') + '/sitemap.xml'}</code></li>
      </ol>
    </>}
 <div className="stack">{keys[tab].map(k => <label key={k}>{labels[k]}{k === 'provider' ? <select value={c.provider} onChange={e => change({
          ...c,
          provider: e.target.value,
          model: ({
            'Gemini': 'gemini-3.8-flash',
            'Claude': 'claude-sonnet-4-6',
            'OpenAI': 'gpt-4.1-mini'
          } as Record<string, string>)[e.target.value]
        })}>{['Gemini', 'Claude', 'OpenAI'].map(p => <option key={p}>{p}</option>)}</select> : typeof c[k] === 'boolean' ? <input type="checkbox" checked={Boolean(c[k])} onChange={e => change({
          ...c,
          // An empty domain box is filled with the address this app is open on, when that is an own domain.
          ...(k === 'seo' && e.target.checked && !c.domain.trim() ? { domain: ownDomain() } : {}),
          [k]: e.target.checked
        })} /> : <input type={typeof c[k] === 'number' ? 'number' : 'text'} value={String(c[k])} onChange={e => change({
          ...c,
          [k]: typeof c[k] === 'number' ? +e.target.value : e.target.value
        })} />}</label>)}
 {!!keys[tab].length && <Button onClick={() => run(async () => {
        new Intl.DateTimeFormat('en', {
          timeZone: c.zone
        });
        if (!(100 >= c.high && c.high > c.possible && c.possible > c.review && c.review > 0 && c.protect >= c.keep && c.keep > c.improve && c.improve > c.edit && c.edit > 0 && c.days >= 0 && Number.isInteger(c.limit) && c.limit >= 1 && c.limit <= 30 && c.slots.split(',').every(t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t.trim())))) throw Error('Check thresholds, daily limit and HH:mm slots.');
        if ((c.seo || c.domain.trim()) && !host(c.domain)) throw Error('Type your domain in the Your domain box, like theminigiggles.com, or untick the Google page option.');
        await save('app_settings', 'main', { ...c, domain: host(c.domain) });
      }, 'Preferences saved')}>Save settings</Button>}</div>
 {tab === 11 && <SiteMap posts={posts} config={config} page={status?.selected} />}
    </TabsContent>
    </Tabs>
 <hr />
    <h3>Server configuration</h3>{!status ? <p>Check Vercel Functions and the service role key.</p> : <>
      <p>Facebook writes {status.writes ? 'enabled' : 'disabled'}</p>{Object.entries(status.configured).map(([k, v]) => <div className="row between setting" key={k}>
        <code>{k}</code>
        <Badge tone={v ? 'good' : 'warn'}>{v ? 'Configured' : 'Missing'}</Badge>
      </div>)}</>}</section>;
}
