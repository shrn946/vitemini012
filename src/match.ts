export type Clip = {
  id: string;
  name?: string;
  title?: string;
  description?: string;
  duration?: number;
  width?: number;
  height?: number;
  hash?: string;
  frames?: string[];
  audio?: number[];
  thumb?: string;
  published?: string;
  views?: number;
  reach?: number;
  reactions?: number;
  comments?: number;
  shares?: number;
  avgWatch?: number;
  watch?: number;
  missing?: boolean;
  [key: string]: any;
};
export const defaults = {
  high: 95,
  possible: 80,
  review: 60,
  protect: 100000,
  keep: 10000,
  improve: 1000,
  edit: 100,
  days: 7,
  provider: 'Gemini',
  model: 'gemini-3.8-flash',
  limit: 3,
  slots: '11:00,17:00,21:00',
  zone: 'Asia/Karachi',
  language: 'English',
  subfolders: true,
  notifications: true,
  thumbs: true,
  seo: false,
  domain: '',
  siteTitle: 'Funny Videos, AI Comedy & Short Reels | MiniGiggles',
  siteAbout: 'Discover funny videos, hilarious AI comedy, desi humor, trending reels, Urdu and Punjabi comedy, funny shayari and entertaining shorts on MiniGiggles.'
};
export type Settings = typeof defaults;
export function dhash(p: Uint8ClampedArray) {
  let s = '';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const i = (y * 9 + x) * 4;
    s += p[i] + 2 * p[i + 1] + p[i + 2] > p[i + 4] + 2 * p[i + 5] + p[i + 6] ? '1' : '0';
  }
  return s;
}
export function similarity(a: string, b: string) {
  if (a.length !== 64 || b.length !== 64 || !a.includes('1') || !a.includes('0') || !b.includes('1') || !b.includes('0')) return 0;
  let n = 0;
  for (let i = 0; i < 64; i++) if (a[i] === b[i]) n++;
  return n / 64;
}
function tokens(s = '') {
  return new Set(s.toLowerCase().replace(/\.\w+$/, '').split(/[^\p{L}\d]+/u).filter(Boolean));
}
export function compare(a: Clip, b: Clip, c = defaults) {
  const evidence: string[] = [];
  let score = 0;
  if (a.hash && a.hash === b.hash) {
    score = 100;
    evidence.push('Identical SHA-256');
  } else {
    const x = tokens(a.name || a.title),
      y = tokens(b.name || b.title);
    const name = [...x].filter(t => y.has(t)).length / Math.max(1, new Set([...x, ...y]).size);
    const duration = a.duration && b.duration ? Math.max(0, 1 - Math.abs(a.duration - b.duration) / Math.max(1, a.duration * .15)) : undefined;
    const ratio = a.width && a.height && b.width && b.height ? Math.abs(1 - a.width * b.height / (a.height * b.width)) < .04 : false;
    if (name) evidence.push('Name ' + Math.round(name * 100) + '%');
    if (duration != null) evidence.push('Duration ' + Math.round(duration * 100) + '%');
    if (ratio) evidence.push(a.width === b.width && a.height === b.height ? 'Same resolution' : 'Same aspect ratio');
    const f = a.frames || [],
      g = b.frames || [],
      multi = Math.min(f.length, g.length) >= 3;
    let visual = 0;
    if (f.length && g.length) {
      visual = multi ? f.reduce((s, h, i) => s + similarity(h, g[i] || ''), 0) / Math.max(f.length, g.length) : Math.max(...f.flatMap(h => g.map(k => similarity(h, k))));
      evidence.push((multi ? 'Frames ' : 'Thumbnail ') + Math.round(visual * 100) + '%');
    }
    let audio = 0;
    if (a.audio?.length && a.audio.length === b.audio?.length) {
      audio = Math.max(0, 1 - a.audio.reduce((s, v, i) => s + Math.abs(v - b.audio![i]), 0) * 3 / a.audio.length);
      evidence.push('Audio envelope ' + Math.round(audio * 100) + '%');
    }
    const strong = Math.max(0, (visual - .55) / .45);
    score = multi ? Math.min(99, 84 * strong + 10 * (duration ?? .5) + 4 * Number(ratio) + 4 * name + 6 * audio) : Math.min(89, 44 * strong + 18 * (duration || 0) + 8 * Number(ratio) + 17 * name + 10 * audio);
    if (duration === 0) score = Math.min(59, score);
  }
  score = Math.round(score);
  return {
    score,
    evidence,
    label: score >= c.high ? 'High confidence' : score >= c.possible ? 'Possible match' : score >= c.review ? 'Manual review' : 'No reliable match'
  };
}
export function performanceRule(v: Clip, c = defaults) {
  if (v.views != null && v.views > c.protect) return 'Protected · above ' + c.protect.toLocaleString() + ' views';
  if (!v.published || !Number.isFinite(Date.parse(v.published))) return 'Unknown publication date';
  if (Date.now() - Date.parse(v.published) < c.days * 86400000) return 'Wait for more data · under ' + c.days + ' days';
  if (v.views == null) return 'Views unavailable';
  const rate = engagement(v);
  const why = ' · ' + v.views.toLocaleString() + ' views' + (rate != null ? ', ' + rate.toFixed(1) + '% engagement' : '') + (v.avgWatch != null ? ', ' + (v.avgWatch / 1000).toFixed(1) + 's average' : '');
  return (v.views >= c.keep ? 'Keep' : (rate ?? 0) >= 5 || v.duration && v.avgWatch && v.avgWatch >= v.duration * 800 ? 'Strong engagement or retention · improve SEO' : v.views >= c.improve ? 'Improve SEO' : v.views >= c.edit ? 'Review for re-upload' : 'Consider editing before re-upload') + why;
}
export function engagement(v: Clip) {
  // Facebook no longer reports reach for videos, so views stand in for it.
  const seen = v.reach || v.views;
  return seen && v.reactions != null && v.comments != null && v.shares != null ? 100 * (v.reactions + v.comments + v.shares) / seen : undefined;
}
// How complete a post's title, text and tags are, out of 100. Facebook says up to five tags work best. This is the app's own check, not a Facebook figure.
export function seoScore(v: Clip) {
  const text = v.description || '', tags = (text.match(/#[\p{L}\p{N}_]+/gu) || []).length;
  const lines = text.split('\n').map(l => l.replace(/#[\p{L}\p{N}_]+/gu, '').trim()).filter(Boolean);
  const headline = v.title || lines[0] || '';
  return (headline ? 30 : 0) + (headline.length >= 20 && headline.length <= 80 ? 20 : 0)
    + (lines.some(l => l !== headline) ? 20 : 0) + (tags >= 3 ? 20 : 0) + (tags && tags <= 5 ? 10 : 0);
}
export type Link = {
  local: string;
  post: string;
  status: string;
};
export function findMatches(locals: Clip[], posts: Clip[], links: Link[], c = defaults) {
  const all = [...locals, ...posts],
    parent = all.map((_, i) => i);
  function root(i: number): number {
    return parent[i] === i ? i : parent[i] = root(parent[i]);
  }
  const buckets = new Map<string, number[]>(),
    best: Record<string, {
      id: string;
      score: number;
    }> = {};
  const rejected = new Set(links.filter(l => l.status === 'rejected').map(l => l.local + ':' + l.post));
  all.forEach((v, i) => {
    const keys: string[] = [];
    if (v.hash) keys.push('h' + v.hash);
    for (const f of v.frames || []) if (f.includes('0') && f.includes('1')) for (let k = 0; k < 64; k += 16) keys.push(k + ':' + f.slice(k, k + 16));
    if (v.name || v.title) keys.push('n' + [...tokens(v.name || v.title)].join(' '));
    if (v.video) keys.push('v' + v.video);
    const candidates = new Set<number>();
    if (all.length < 400) for (let j = 0; j < i; j++) candidates.add(j);
    for (const k of new Set(keys)) {
      const b = buckets.get(k) || [];
      for (const j of b) candidates.add(j);
      if (k.startsWith('h') || k.startsWith('v')) {
        if (!b.length || i >= locals.length && b.at(-1)! < locals.length) b.push(i);
      } else if (b.length < 300) b.push(i);
      buckets.set(k, b);
    }
    for (const j of candidates) {
      const u = all[j],
        cross = i >= locals.length && j < locals.length;
      if (cross && rejected.has(u.id + ':' + v.id)) continue;
      const {
        score
      } = compare(u, v, c);
      if (cross) {
        if (score >= c.review && score > (best[u.id]?.score || 0)) best[u.id] = {
          id: v.id,
          score
        };
      } else if (score >= c.possible || u.video && u.video === v.video) parent[root(i)] = root(j);
    }
  });
  const groups: Record<number, string[]> = {};
  all.forEach((v, i) => (groups[root(i)] ??= []).push(v.id));
  return {
    best,
    groups: Object.values(groups).filter(g => g.length > 1)
  };
}
