import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Group, Share } from '../server/shares';
import { address } from '../server/heads';
import { call } from './data';

// The admin's own tool, shown on the public website only after the server has accepted the sign-in.
export type Shareable = { id: string; title: string; url: string; page?: string };
const apps = { facebook: 'Facebook', whatsapp: 'WhatsApp' } as const;
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
// datetime-local works in the computer's own time.
const local = (iso?: string) => iso ? new Date(+new Date(iso) - new Date(iso).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
const linkOf = (v: Shareable) => v.page ? address + v.page + '?utm_source=group&utm_medium=social&utm_campaign=share' : v.url;

export default function SharePanel({ video, open, close }: { video?: Shareable; open?: string; close: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [groups, keep] = useState<Group[]>();
  const [shares, list] = useState<Share[]>([]);
  // The share now being posted group by group.
  const [current, show] = useState<Share>();
  const [caption, write] = useState(video ? video.title : '');
  const [picked, pick] = useState<string[]>([]);
  const [at, setAt] = useState('');
  const [note, say] = useState('');
  const [busy, wait] = useState(false);
  // Stays open while groups are being added one after another.
  const [adding, unfold] = useState(false);

  useEffect(() => {
    if (!box.current?.open) box.current?.showModal();
    call('shares').then(r => {
      keep(r.groups);
      list(r.shares);
      const asked = (r.shares as Share[]).find(s => s.id === open);
      if (asked) show(asked);
    }, e => say(e.message));
  }, [open]);

  const run = async (job: () => Promise<void>) => {
    wait(true);
    say('');
    try {
      await job();
    } catch (e) {
      say((e as Error).message);
    }
    wait(false);
  };
  const put = (share: Share) => list(all => [share, ...all.filter(s => s.id !== share.id)]);
  const plan = (later: boolean) => run(async () => {
    if (!video) return;
    if (later && !(+new Date(at) > Date.now())) throw Error('Choose a time that is still to come.');
    if (!picked.length) throw Error('Choose at least one group.');
    const { share } = await call('share-save', { share: { id: crypto.randomUUID(), title: video.title, link: linkOf(video), caption: caption.trim(), groups: picked, ...(later ? { at: new Date(at).toISOString() } : {}) } });
    put(share);
    if (later) say('Scheduled for ' + when(share.at) + '. You will get an email then, and you press Post in each group.');
    else show(share);
  });
  // Copying and opening both happen on the click itself, so the browser allows them.
  const post = (share: Share, group: Group) => {
    const text = (share.caption ? share.caption + '\n\n' : '') + share.link;
    void navigator.clipboard.writeText(text).then(() => say(group.app === 'facebook' ? 'Copied. Paste it in ' + group.name + ' and press Post.' : 'Choose ' + group.name + ' in WhatsApp and press Send.'), () => say('The browser did not allow copying. Copy the caption by hand.'));
    void run(async () => {
      const r = await call('share-sent', { id: share.id, group: group.id });
      show(r.share);
      put(r.share);
    });
  };
  const addGroup = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget, data = new FormData(form);
    const one = { id: crypto.randomUUID(), app: String(data.get('app')) as Group['app'], name: String(data.get('name')).trim(), url: String(data.get('url')).trim() };
    if (one.app === 'facebook' && !/^https:\/\/((www|m|web)\.)?facebook\.com\/groups\/\S+$/.test(one.url)) return say('Paste the group’s address, like https://www.facebook.com/groups/123');
    if (one.url && one.app === 'whatsapp' && !one.url.startsWith('https://chat.whatsapp.com/')) return say('A WhatsApp link starts with https://chat.whatsapp.com/. You can leave it empty.');
    void run(async () => {
      keep((await call('share-groups', { groups: [...groups!, one] })).groups);
      pick(p => [...p, one.id]);
      form.reset();
    });
  };
  const dropGroup = (group: Group) => {
    if (confirm('Remove ' + group.name + ' from your list?')) void run(async () => keep((await call('share-groups', { groups: groups!.filter(g => g.id !== group.id) })).groups));
  };
  const drop = (share: Share) => {
    if (confirm('Remove this share?')) void run(async () => {
      await call('share-delete', { id: share.id });
      list(all => all.filter(s => s.id !== share.id));
    });
  };
  // The last time this video was marked as posted in a group.
  const before = (group: string) => video && shares.filter(s => s.link === linkOf(video)).map(s => s.sent[group]).filter(Boolean).sort().at(-1);
  const waiting = shares.filter(s => s.waiting === 'yes');

  return <dialog ref={box} className="site-sharing" aria-label="Share to groups" onClose={close} onClick={e => e.target === box.current && box.current.close()}>
    <div className="site-sharing-body">
      <div className="site-sharing-top">
        <h2>Share to groups</h2>
        <button type="button" onClick={() => box.current?.close()}>Close</button>
      </div>
      {note && <p className="site-sharing-note" role="status">{note}</p>}
      {!groups ? <p>Loading…</p> : current ? <>
        <p><strong>{current.title}</strong></p>
        <p className="site-sharing-text" dir="auto">{current.caption}{'\n\n'}{current.link}</p>
        <ul>
          {current.groups.map(id => {
            const group = groups.find(g => g.id === id);
            if (!group) return null;
            const done = current.sent[id];
            const href = group.app === 'facebook' ? group.url : 'https://wa.me/?text=' + encodeURIComponent((current.caption ? current.caption + '\n\n' : '') + current.link);
            return <li key={id}>
              <span>{group.name}<small>{apps[group.app]}{done && ' · opened ' + when(done)}</small></span>
              <a href={href} target="_blank" rel="noreferrer" onClick={() => post(current, group)}>{done ? 'Open again' : 'Copy and open'}</a>
            </li>;
          })}
        </ul>
        <button type="button" onClick={() => show(undefined)}>Back</button>
      </> : <>
        {video && <>
          <p><strong>{video.title}</strong></p>
          <label>Caption<textarea dir="auto" rows={4} maxLength={5000} value={caption} onChange={e => write(e.target.value)} /></label>
          <small>The video’s link is added under the caption.</small>
        </>}
        <h3>Your groups</h3>
        <ul>
          {groups.map(g => {
            const last = before(g.id);
            return <li key={g.id}>
              <label className="site-sharing-pick">
                {video && <input type="checkbox" checked={picked.includes(g.id)} onChange={e => pick(p => e.target.checked ? [...p, g.id] : p.filter(id => id !== g.id))} />}
                <span>{g.name}<small>{apps[g.app]}{last && ' · shared ' + when(last)}</small></span>
              </label>
              <button type="button" onClick={() => dropGroup(g)} aria-label={'Remove ' + g.name}>Remove</button>
            </li>;
          })}
          {!groups.length && <li>No groups yet. Add your first one below.</li>}
        </ul>
        <details open={adding || !groups.length} onToggle={e => unfold(e.currentTarget.open)}>
          <summary>Add a group</summary>
          <form onSubmit={addGroup}>
            <label>App<select name="app"><option value="facebook">Facebook</option><option value="whatsapp">WhatsApp</option></select></label>
            <label>Group name<input name="name" required maxLength={100} /></label>
            <label>Group link (needed for Facebook)<input name="url" type="url" maxLength={500} /></label>
            <button disabled={busy}>Add</button>
          </form>
        </details>
        {video && <div className="site-sharing-send">
          <button type="button" className="hot" disabled={busy} onClick={() => void plan(false)}>Send now</button>
          <label>Or send later<input type="datetime-local" value={at} min={local(new Date().toISOString())} onChange={e => setAt(e.target.value)} /></label>
          <button type="button" disabled={busy || !at} onClick={() => void plan(true)}>Schedule</button>
        </div>}
        {waiting.length > 0 && <>
          <h3>Waiting to be posted</h3>
          <ul>
            {waiting.map(s => <li key={s.id}>
              <span>{s.title}<small>{s.at ? (+new Date(s.at) > Date.now() ? 'Due ' : 'Due since ') + when(s.at) : 'Started ' + when(s.made)}</small></span>
              <button type="button" onClick={() => { say(''); show(s); }}>Open</button>
              <button type="button" onClick={() => drop(s)}>Delete</button>
            </li>)}
          </ul>
        </>}
      </>}
    </div>
  </dialog>;
}
