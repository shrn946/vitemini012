import { useState } from 'react';
import { Laugh } from 'lucide-react';
import { everyTopic, inTopic, topicsOf, trending, type Topic } from '../server/topics';
import { t } from './words';

type Film = { id: string; title: string; description: string; thumb?: string };

// Links to topic pages, looking like the sort buttons.
export function TopicLinks({ list = everyTopic }: { list?: Topic[] }) {
  return <nav className="site-filters" aria-label={t('topics')}>
    {list.map(topic => <a key={topic.slug} className="site-button" href={'/topic/' + topic.slug}>{topic.name}</a>)}
  </nav>;
}

function Cover({ src }: { src?: string }) {
  const [broken, fail] = useState(false);
  return <span className="site-shot">{src && !broken ? <img src={src} alt="" loading="lazy" onError={() => fail(true)} /> : <Laugh className="site-coverless" aria-hidden="true" />}</span>;
}

// Every topic with the cover of its newest video. A video in two topics is the picture of one only.
export function TopicGrid({ videos, hot }: { videos: Film[]; hot: Film[] }) {
  const used = new Set<string>();
  return <div className="site-grid">{everyTopic.map(topic => {
    const own = topic === trending ? hot : inTopic(topic, videos), face = own.find(v => v.thumb && !used.has(v.id));
    if (face) used.add(face.id);
    return !!own.length && <a key={topic.slug} className="site-card" href={'/topic/' + topic.slug}>
      <Cover src={face?.thumb} />
      <strong>{topic.name}</strong>
      <small>{t('videoCount', { count: own.length })}</small>
    </a>;
  })}</div>;
}

// Below a list: what the topic is about, and the way to the others.
export function TopicEnd({ topic }: { topic: Topic }) {
  return <div className="site-wrap">
    <h2>{t('aboutTopic')}</h2>
    <p className="site-text">{topic.more}</p>
    <h2 className="site-next">{t('moreTopics')}</h2>
    <TopicLinks list={everyTopic.filter(other => other !== topic)} />
  </div>;
}

// Home, videos, and the main category of this video. The server's page has the same line, and Google gets it as data.
export function Crumbs({ video }: { video: Film }) {
  const main = topicsOf(video)[0];
  return <nav className="site-crumbs" aria-label={t('crumbs')}>
    <a href="/">{t('home')}</a><a href="/videos">{t('videos')}</a>{main && <a href={'/topic/' + main.slug}>{main.name}</a>}
  </nav>;
}

export function VideoTopics({ video }: { video: Film }) {
  const own = topicsOf(video);
  return own.length ? <><strong className="site-label">{t('moreLike')}</strong><TopicLinks list={own} /></> : null;
}
