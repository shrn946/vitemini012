import { ExternalLink } from 'lucide-react';
import type { Clip } from './match';
import LinkMaker from './LinkMaker';
import type { Run } from './ui';
import { Button } from './components/ui/button';
const guide: [string, string][] = [
  ['Visitors right now', 'Reports, Realtime'],
  ['Where visitors come from', 'Reports, Acquisition, Traffic acquisition'],
  ['Visits from your own links', 'The same report. Open the list above the first column and choose Session campaign'],
  ['Most viewed videos and pages', 'Reports, Engagement, Pages and screens'],
  ['Countries and cities', 'Reports, User attributes, Demographic details'],
  ['Phones and computers', 'Reports, Tech, Tech details']
];
export default function Traffic({ posts, run }: { posts: Clip[]; run: Run }) {
  return <>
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
