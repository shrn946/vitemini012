type Film = { id: string; title: string; description: string };
const wordsOf = (v: Film) => new Set((v.title + ' ' + v.description).toLowerCase().match(/[\p{L}\p{M}\p{N}]{3,}/gu) || []);
function mixed<T>(list: T[]) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
// The videos that share the most words and tags with this one, in a random order, then all the others at random.
// A word that few videos use counts most, so #MiniGiggles, which is everywhere, counts for almost nothing.
export function related<T extends Film>(video: Film, all: T[], close = 32) {
  const own = wordsOf(video), others = all.filter(v => v.id !== video.id).map(v => ({ v, words: wordsOf(v) }));
  const weight = new Map([...own].map(w => [w, Math.log((others.length + 1) / (1 + others.filter(o => o.words.has(w)).length))]));
  const ranked = others.map(({ v, words }) => ({ v, score: [...own].reduce((sum, w) => words.has(w) ? sum + weight.get(w)! : sum, 0) })).sort((a, b) => b.score - a.score).map(o => o.v);
  return [...mixed(ranked.slice(0, close)), ...mixed(ranked.slice(close))];
}
