import { useState } from 'react';
import { split, tagList } from '../server/text';
import { call } from './data';
import type { Clip } from './match';
import type { Run } from './ui';
import { Button } from './components/ui/button';
const Count = ({ text, best }: { text: string; best: number }) => <small>{text.trim().length} characters. Up to {best} is best for Google.</small>;
// The title, description and tags of one Facebook video, as the website shows them.
export default function PostText({ post, locked, busy, run }: { post: Clip; locked: string; busy: boolean; run: Run }) {
  const facebook = split(post.description || '');
  const [start] = useState<string[]>(() => {
    if (post.web) return post.web;
    // Facebook can have a title of its own. The first line of the text is then part of the description.
    const own = post.original && post.original !== facebook[0];
    return [post.original || facebook[0], own ? [facebook[0], facebook[1]].filter(Boolean).join(' ') : facebook[1], facebook[2]];
  });
  const [title, setTitle] = useState(start[0]),
    [description, setDescription] = useState(start[1]),
    [tags, setTags] = useState(start[2]);
  const send = (both: boolean) => run(() => call('text', { id: post.id, title, description, tags, facebook: both }), both ? 'Saved on the website and on Facebook' : 'Saved. The website shows it in about a minute.');
  return <div className="post-edit">
    <label>Title<input dir="auto" maxLength={200} value={title} onChange={e => setTitle(e.target.value)} /><Count text={title} best={60} /></label>
    <label>Description<textarea dir="auto" rows={3} maxLength={1000} value={description} onChange={e => setDescription(e.target.value)} /><Count text={description} best={155} /></label>
    <label>Tags<input dir="auto" value={tags} placeholder="#UrduComedy #FunnyKids #MiniGiggles" onChange={e => setTags(e.target.value)} onBlur={() => setTags(tagList(tags).join(' '))} /></label>
    <div className="row">
      <Button disabled={busy || !title.trim()} onClick={() => send(false)}>Save to website</Button>
      <button disabled={!!locked || !title.trim()} onClick={() => confirm('Save this on the website and replace the whole text of the Facebook post?') && send(true)}>Save to website and Facebook</button>
    </div>
    {locked && <small role="status">{locked}</small>}
    <details><summary>Text on Facebook now</summary><p dir="auto">{post.description || 'No text'}</p></details>
  </div>;
}
