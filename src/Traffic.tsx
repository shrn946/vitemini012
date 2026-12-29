import { ExternalLink } from 'lucide-react';
import { coverPath, toPost, videoPath } from '../server/seo';
import type { Clip } from './match';
import LinkMaker from './LinkMaker';
import { date, fmt, title, type Run } from './ui';
import { Button } from './components/ui/button';
const guide: [string, string][] = [
  ['Visitors right now', 'Reports, Realtime'],
  ['Where visitors come from', 'Reports, Acquisition, Traffic acquisition'],
  ['Visits from your own links', 'The same report. Open the list above the first column and choose Session campaign'],
  ['Most viewed videos and pages', 'Reports, Engagement, Pages and screens'],
  ['Countries and cities', 'Reports, User attributes, Demographic details'],
  ['Phones and computers', 'Reports, Tech, Tech details']
];
// The videos posted in the last two weeks that have been watched the most.
function TopRecent({ posts }: { posts: Clip[] }) {
  const since = Date.now() - 14 * 86400000;
  const top = posts.filter(p => p.source === 'Graph' && p.url && p.views != null && Date.parse(p.published || '') >= since).sort((a, b) => b.views! - a.views!).slice(0, 12);
  return <section className="top-recent">
    <h2>Top videos of the last two weeks</h2>
    <small>Videos posted in the last 14 days, most viewed first. Views are Facebook's, as of the last sync.</small>
    {top.length ? <div className="cards">{top.map((p, i) => <article key={p.id}>
      {p.thumb ? <img className="thumb" loading="lazy" src={coverPath(p.id)} alt="" /> : <span className="thumb" />}
      <b title={title(p)}>{i + 1}. {title(p)}</b>
      <small>{fmt(p.views)} views · {date(p.published)}</small>
      <div className="row">
        <a href={'https://theminigiggles.com' + videoPath(toPost(p.id, p))} target="_blank" rel="noreferrer">Website page</a>
        <a href={p.url} target="_blank" rel="noreferrer">Facebook</a>
      </div>
    </article>)}</div> : <p>No video posted in the last 14 days has a view count yet. Press Sync latest.</p>}
  </section>;
}
export default function Traffic({ posts, run }: { posts: Clip[]; run: Run }) {
  return <>
    <TopRecent posts={posts} />
    <section className="traffic">
      <div className="row between">
        <h2>Your visitors</h2>
        <Button asChild><a href="https://analytics.google.com/" target="_blank" rel="noreferrer"><ExternalLink />Open Google Analytics</a></Button>
      </div>
      <p>Google Analytics counts the visits to your website. Sign in with the Google account you used to set it up. Choose the dates at the top right of a report.</p>
      <dl>{guide.map(([what, where]) => <div key={what}><dt>{what}</dt><dd>{where}</dd></div>)}</dl>
      <small>Only visitors who press Accept on the cookie message are counted, so the real numbers are higher. New visits can take a day to appear in the reports. Google sometimes changes the names in its menu.</small>
    </section>
    <LinkMaker posts={posts} run={run} />
  </>;
}
