import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Images, Laugh, X } from 'lucide-react';
import { t } from './words';
export type Picture = { id: string; text: string; url: string; published?: string; count: number };
// The addresses never change; api/seo.ts asks Facebook for the picture behind them.
export const pictureUrl = (id: string, n = 0, small = false) => '/picture/' + id.split('_').at(-1) + '-' + n + (small ? '-s' : '') + '.jpg';
const headline = (p: Picture) => p.text.split('\n').find(l => l.trim() && !l.trim().startsWith('#'))?.trim() || '';
const day = (p: Picture) => p.published && new Date(p.published).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
// The newest one is shown large, so it needs the full picture.
function Tile({ picture, open, lead }: { picture: Picture; open: () => void; lead: boolean }) {
  const [broken, fail] = useState(false);
  return <button type="button" className={'site-picture' + (lead ? ' lead' : '')} aria-label={t('openPicture') + (headline(picture) && ': ' + headline(picture))} onClick={open}>
    <span className="site-photo">
      {broken ? <Laugh className="site-coverless" aria-hidden="true" /> : <img src={pictureUrl(picture.id, 0, !lead)} alt="" loading={lead ? 'eager' : 'lazy'} onError={() => fail(true)} />}
      {picture.count > 1 && <span className="site-many"><Images aria-hidden="true" />{picture.count}</span>}
    </span>
    <span className="site-caption">
      {headline(picture) && <strong dir="auto">{headline(picture)}</strong>}
      <small>{day(picture)}</small>
    </span>
  </button>;
}
// Each picture of the open post, then on to the next post.
function Viewer({ list, at, go, close }: { list: { picture: Picture; n: number }[]; at: number; go: (at: number) => void; close: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const { picture, n } = list[at];
  useEffect(() => {
    const dialog = box.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const step = (by: number) => go((at + by + list.length) % list.length);
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (by) go((at + by + list.length) % list.length);
    };
    addEventListener('keydown', press);
    return () => removeEventListener('keydown', press);
  }, [at, go, list.length]);
  return <dialog ref={box} className="site-viewer" aria-label={headline(picture) || t('gallery')} onClose={close} onClick={e => {
    if (e.target === e.currentTarget) close();
  }}>
    <div className="site-viewer-in">
      <div className="site-viewer-photo"><img key={picture.id + n} src={pictureUrl(picture.id, n)} alt={headline(picture)} /></div>
      <div className="site-viewer-text">
        <small>{day(picture)}{picture.count > 1 && ' · ' + (n + 1) + ' / ' + picture.count}</small>
        {picture.text && <p dir="auto" tabIndex={0}>{picture.text}</p>}
        <div className="site-actions">
          <a className="site-button hot" href={picture.url} target="_blank" rel="noreferrer">{t('seeFacebook')}<ArrowUpRight aria-hidden="true" /></a>
          {list.length > 1 && <div className="site-turn">
            <button type="button" className="site-button" aria-label={t('previousPicture')} onClick={() => step(-1)}><ArrowLeft /></button>
            <button type="button" className="site-button" aria-label={t('nextPicture')} onClick={() => step(1)}><ArrowRight /></button>
          </div>}
        </div>
      </div>
      <button type="button" className="site-button site-viewer-close" aria-label={t('close')} onClick={close}><X /></button>
    </div>
  </dialog>;
}
export default function Gallery({ pictures }: { pictures: Picture[] }) {
  // The large one takes the room of four, so 21 fill the rows of two, three and four.
  const [limit, more] = useState(21),
    [open, show] = useState(-1);
  const list = pictures.flatMap(picture => Array.from({ length: picture.count }, (_, n) => ({ picture, n })));
  if (!pictures.length) return <p>{t('noPictures')}</p>;
  return <>
    <div className="site-wall">{pictures.slice(0, limit).map((p, i) => <Tile key={p.id} picture={p} lead={!i} open={() => show(list.findIndex(i => i.picture === p))} />)}</div>
    {pictures.length > limit && <button type="button" className="site-button" onClick={() => more(limit + 24)}>{t('showMore')}</button>}
    {list[open] && <Viewer list={list} at={open} go={show} close={() => show(-1)} />}
  </>;
}
