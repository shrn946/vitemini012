import { useState } from 'react';
import { call, type Row } from './data';
import { day, type Run } from './ui';
export default function Queue({
  jobs,
  history,
  run,
  zone,
  calendar,
  open
}: {
  jobs: Row[];
  history: Row[];
  run: Run;
  zone: string;
  calendar: boolean;
  open: (id: string) => void;
}) {
  const [month, set] = useState(day(new Date().toISOString(), zone).slice(0, 7));
  const [y, m] = month.split('-').map(Number);
  const control = (j: Row, op: string, due?: string) => call('control', {
    id: j.id,
    op,
    due
  });
  return <section>
    <div className="row between">
      <h2>Publishing queue</h2>
      <div className="row">{['pause', 'resume'].map(op => <button key={op} onClick={() => run(async () => {
          for (const j of jobs) if (j.state === (op === 'pause' ? 'queued' : 'paused')) await control(j, op);
        })}>{op} queue</button>)}</div>
    </div>
 {calendar && <>
      <input aria-label="Month" type="month" value={month} onChange={e => e.target.value && set(e.target.value)} />
      <div className="calendar">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => <b key={d}>{d}</b>)}{Array.from({
          length: new Date(y, m, 0).getDate()
        }, (_, i) => <article key={i} style={i === 0 ? {
          gridColumnStart: new Date(y, m - 1, 1).getDay() + 1
        } : {}}>{i + 1}{jobs.filter(j => j.due && day(j.due, zone) === month + '-' + String(i + 1).padStart(2, '0') && !['cancelled'].includes(j.state!)).map(j => <small key={j.id}>{j.data.title}</small>)}</article>)}</div>
    </>}
 {!jobs.length && <p>No uploads queued. Review a local video to stage it for publication.</p>}
 {jobs.map(j => <article key={j.id}>
      <b>{j.data.title} · {j.state}</b>
      <p>{new Date(j.due!).toLocaleString('en', {
          timeZone: zone
        })} {zone} · {j.data.message}</p>
      <div className="row">{(j.state === 'queued' ? ['pause', 'reschedule', 'cancel'] : j.state === 'paused' ? ['resume', 'reschedule', 'cancel'] : j.state === 'failed' ? ['retry', 'cancel'] : []).map(op => <button key={op} onClick={() => run(async () => {
          if (op === 'cancel' && !confirm('Cancel this upload and remove its staged copy?')) return;
          const date = op === 'reschedule' ? prompt('New time with UTC offset, e.g. 2027-01-01T17:00:00+05:00') : null;
          if (op === 'reschedule' && !date) return;
          await control(j, op, date ? new Date(date).toISOString() : undefined);
        })}>{op}</button>)}{j.state === 'published' && j.data.original && <button onClick={() => open(j.data.original)}>Review original post</button>}</div>
    </article>)}
 <h3>Upload history</h3>{history.map(j => <p key={j.id}>{j.data.title} · {j.data.message} · {j.data.post}</p>)}</section>;
}
