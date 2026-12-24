import type { ReactNode } from 'react';
import { minutes, stories, type Story } from '../server/stories';
import { t } from './words';

const cover = (s: Story) => '/cover/' + s.video.id.split('_')[1] + '.jpg';

export function StoryGrid({ list = stories }: { list?: Story[] }) {
  return <div className={'site-grid' + (list.length > 4 ? ' site-stories' : '')}>{list.map(s => <a key={s.slug} className="site-card" href={'/story/' + s.slug}>
    <span className="site-shot"><img src={cover(s)} alt="" loading="lazy" /></span>
    <strong>{s.name}</strong>
    <small>{t('readTime', { count: minutes(s) })}</small>
  </a>)}</div>;
}

// The story in a column that is easy to read, with its video beside it, or below it on a phone.
export function StoryText({ story, children }: { story: Story; children: ReactNode }) {
  return <>
    <div className="site-wrap site-story">
      <div className="site-tale">
        {story.text.map((part, i) => <p key={i}>{part}</p>)}
        <h2>{t('storyWords')}</h2>
        <dl>{story.words.map(([word, meaning]) => <div key={word}><dt>{word}</dt><dd>{meaning}</dd></div>)}</dl>
      </div>
      <div className="site-beside">
        <h2>{t('storyVideo')}</h2>
        {children}
      </div>
    </div>
    <div className="site-wrap">
      <h2>{t('moreStories')}</h2>
      <StoryGrid list={stories.filter(s => s !== story).slice(0, 4)} />
    </div>
  </>;
}
