import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Copy, Download, Mail, Search, Send, Trash2 } from 'lucide-react';
import { call } from './data';
import { download, toCsv } from './export';
import { date, usePref, type Run } from './ui';
import { Badge } from './components/ui/badge';
import { Button } from './components/ui/button';
type Person = { email: string; joined: string; unsubscribed: boolean };
type List = { ready: boolean; problem?: string; people: Person[]; sent: { id: string; name: string; status: string; at: string }[] };
const size = 50;
const people = (n: number) => n.toLocaleString() + (n === 1 ? ' person' : ' people');
export default function Subscribers({ run, busy }: { run: Run; busy: boolean }) {
  const { data, error, isPending } = useQuery<List>({ queryKey: ['subscribers'], queryFn: () => call('subscribers') });
  // Kept in the browser, so that a half-written email is not lost.
  const [mail, write] = usePref('letter', { subject: '', text: '', videos: 3 });
  const [query, search] = useState(''),
    [at, turn] = useState(0),
    [left, tell] = useState(0),
    [html, show] = useState('');
  const change = (part: Partial<typeof mail>) => {
    write({ ...mail, ...part });
    show('');
  };
  const all = [...(data?.people || [])].sort((a, b) => b.joined.localeCompare(a.joined));
  const active = all.filter(p => !p.unsubscribed),
    shown = all.filter(p => p.email.includes(query.trim().toLowerCase()));
  const pages = Math.max(1, Math.ceil(shown.length / size)),
    now = Math.min(at, pages - 1);
  const empty = !mail.subject.trim() || !mail.text.trim(),
    stop = busy || !data?.ready || !!data.problem;
  function sendAll() {
    if (!confirm('Send "' + mail.subject.trim() + '" to ' + people(active.length) + ' now?\n\nThis cannot be undone.')) return;
    run(async () => {
      try {
        for (;;) {
          const r: { left: number; sent: number; refused: number } = await call('mail-send', mail);
          tell(r.left);
          if (r.left) continue;
          write({ ...mail, subject: '', text: '' });
          show('');
          return 'The email is on its way to ' + people(r.sent) + (r.refused ? '. Resend did not accept ' + r.refused + ' of the addresses' : '');
        }
      } finally {
        tell(0);
      }
    });
  }
  if (isPending) return <div className="skeleton">Loading subscribers…</div>;
  return <div className="subscribers">
    {error && <p role="alert">{error.message}</p>}
    {data?.problem && <p role="alert">{data.problem}</p>}
    {data && !data.ready && <p role="status">Sending is off: add RESEND_API_KEY in Vercel, then redeploy. You can still see the list and write your email.</p>}
    <section>
      <h2>Write an email</h2>
      <label>Subject<input maxLength={150} value={mail.subject} onChange={e => change({ subject: e.target.value })} placeholder="New giggles this week" /></label>
      <label>Message<textarea dir="auto" rows={8} maxLength={10000} value={mail.text} onChange={e => change({ text: e.target.value })} placeholder="Leave an empty line to start a new paragraph. Links work by themselves." /></label>
      <label>Newest videos to add<select value={mail.videos} onChange={e => change({ videos: Number(e.target.value) })}>{[0, 1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{n || 'None'}</option>)}</select></label>
      <div className="row">
        <button disabled={busy || empty} onClick={() => run(async () => show((await call('mail-preview', mail)).html), 'Preview ready')}>Preview</button>
        <button disabled={stop || empty} onClick={() => run(async () => 'Test sent to ' + (await call('mail-test', mail)).email)}>Send a test to me</button>
        <Button disabled={stop || empty || !active.length} onClick={sendAll}><Send />Send to {people(active.length)}</Button>
      </div>
      <small>From MiniGiggles, hello@theminigiggles.com. Every email has an Unsubscribe link at the bottom.</small>
      {left > 0 && <p role="status">Preparing the list, {left.toLocaleString()} to go. Keep this page open.</p>}
      {html && <iframe title="Preview of the email" sandbox="" srcDoc={html} />}
    </section>
    <section>
      <div className="row between">
        <h2>Subscribers</h2>
        <div className="row">
          <button disabled={busy || !active.length} onClick={() => run(() => navigator.clipboard.writeText(active.map(p => p.email).join('\n')), 'Copied ' + people(active.length))}><Copy />Copy</button>
          <button disabled={busy || !all.length} onClick={() => run(async () => download('subscribers.csv', toCsv([['Email', 'Joined', 'Status'], ...all.map(p => [p.email, p.joined.slice(0, 10), p.unsubscribed ? 'Unsubscribed' : 'Subscribed'])])), 'List downloaded')}><Download />Excel (CSV)</button>
        </div>
      </div>
      {!all.length ? <div className="empty"><Mail /><h3>No subscribers yet</h3><p>People who use the Subscribe form on your website are listed here.</p></div> : <>
        <p>{people(active.length)} will get your emails{all.length > active.length && ', ' + (all.length - active.length).toLocaleString() + ' unsubscribed'}.</p>
        <div className="search"><Search /><input placeholder="Search addresses" aria-label="Search addresses" value={query} onChange={e => {
          search(e.target.value);
          turn(0);
        }} /></div>
        <ul className="log">{shown.slice(now * size, now * size + size).map(p => <li key={p.email}>
          <span>{p.email} {p.unsubscribed && <Badge>Unsubscribed</Badge>}</span>
          <div className="row"><time dateTime={p.joined}>{date(p.joined)}</time>
            <button disabled={busy} aria-label={'Delete ' + p.email} title="Delete" onClick={() => confirm('Delete ' + p.email + ' from your list?') && run(() => call('subscriber-delete', { email: p.email }), 'Deleted')}><Trash2 /></button></div>
        </li>)}</ul>
        {!shown.length && <p>No address matches your search.</p>}
        {pages > 1 && <nav className="pager" aria-label="Subscriber pages">
          <button disabled={!now} onClick={() => turn(now - 1)}>‹ Previous</button>
          <span>Page {now + 1} of {pages}</span>
          <button disabled={now + 1 >= pages} onClick={() => turn(now + 1)}>Next ›</button>
        </nav>}
      </>}
    </section>
    {!!data?.sent.length && <section>
      <h2>Sent emails</h2>
      <ul className="log">{data.sent.map(m => <li key={m.id}><span>{m.name} <Badge>{m.status}</Badge></span><time dateTime={m.at}>{date(m.at)}</time></li>)}</ul>
    </section>}
  </div>;
}
