const emoji = /\p{Extended_Pictographic}/u;
const pieces = (word: string) => 'Segmenter' in Intl ? [...new Intl.Segmenter().segment(word)].map(s => s.segment) : [word];

// The big title of an inner page: its words hop in a wave, a line is drawn under the last one and emojis wiggle.
// The text itself is always visible, also before and during the movement. The home page has its own in Site.tsx.
export default function Title({ children: text }: { children: string }) {
  // Words in separate boxes would mix up lines that are written from right to left.
  if (/[\u0590-\u08ff]/.test(text)) return <h1 dir="auto">{text}</h1>;
  const words = text.split(/\s+/).filter(Boolean), last = words.findLastIndex(w => /[\p{L}\p{N}]/u.test(w));
  return <h1 key={text} className="site-title" dir="auto">{words.flatMap((word, i) => {
    const style = { animationDelay: 350 + Math.min(i, 14) * 80 + 'ms' };
    return [i ? ' ' : '', <span key={i} className={'site-hop' + (i === last ? ' site-scribble' : '')} style={style}><span>
      {emoji.test(word) ? pieces(word).map((x, n) => emoji.test(x) ? <span key={n} className="site-emoji" style={{ animationDelay: 900 + n * 160 + 'ms' }}>{x}</span> : x) : word}
    </span>{i === last && <svg viewBox="0 0 300 20" preserveAspectRatio="none" aria-hidden="true"><path pathLength={1} d="M4 13q18-12 37 0t37 0 37 0 37 0 37 0 37 0 37 0 33-2" /></svg>}</span>];
  })}</h1>;
}
