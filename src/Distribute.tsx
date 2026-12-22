import { useState } from 'react';
import { getFile, inspect, checkpoint, type Control } from './scanner';
import { stage } from './stage';
import { nextSlot, localTime } from './schedule';
import { call, type Row } from './data';
import type { Clip, Settings } from './match';
import { Button } from './components/ui/button';
type Props = {
  owner: string;
  items: Clip[];
  page: string;
  enabled: boolean;
  c: Settings;
  jobs: Row[];
  drafts: Map<string, Record<string, any>>;
  start: (fn: (control: Control) => Promise<string>) => void;
};
export default function Distribute({
  owner,
  items,
  page,
  enabled,
  c,
  jobs,
  drafts,
  start
}: Props) {
  const [progress, show] = useState('');
  const available = items.filter(v => !v.missing && !v.uploaded && !v.scheduled && drafts.get(v.id)?.title);
  async function distribute(control: Control) {
    const queue = [...jobs];
    const plan = available.map(v => {
      const due = nextSlot(c, queue),
        draft = drafts.get(v.id)!;
      queue.push({
        due,
        state: 'queued',
        id: v.id,
        data: {},
        created_at: ''
      });
      return {
        v,
        due,
        draft
      };
    });
    const summary = plan.map(({
      v,
      due,
      draft
    }) => localTime(new Date(due), c.zone) + ' · ' + v.name + ' · ' + draft.title).join('\n');
    if (!confirm('Stage and publish these Reels to ' + page + ' in ' + c.zone + '? Check Facebook for existing uploads first.\n' + summary)) return 'Cancelled';
    let count = 0;
    for (const {
      v,
      due,
      draft
    } of plan) {
      await checkpoint(control);
      const file = await getFile(v.id, owner),
        meta = await inspect(file);
      if (meta.hash !== v.hash) throw Error('File changed. Rescan ' + v.name);
      const id = crypto.randomUUID();
      await checkpoint(control);
      await stage(owner + '/' + id, file, t => show(count + 1 + ' / ' + plan.length + ' · ' + t), new AbortController().signal);
      await call('enqueue', {
        id,
        local: v.id,
        kind: 'Reel',
        due,
        hash: v.hash,
        title: draft.title,
        description: [draft.description, draft.hashtags].filter(Boolean).join('\n'),
        confirmed: true
      });
      count++;
    }
    show('');
    return count + ' Reels scheduled';
  }
  return <section>
    <h2>Distribute new Reels</h2>
    <p>Select up to 20 unlinked originals with saved titles. Review each draft first. Available slots in {c.zone} · {c.slots}. Pausing or cancelling stops before the next file.</p>
    <Button disabled={!enabled || !available.length || available.length !== items.length || available.length > 20} onClick={() => start(distribute)}>Schedule {available.length} eligible Reels</Button> {progress}</section>;
}
