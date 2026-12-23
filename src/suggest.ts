// Rewritten titles and tags, kept in the app until someone saves one to Facebook.
const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];

// Tags typed without their #, such as "TrendingReels" or "Viral Trending".
const camel = /[a-z][A-Z]|^AI[A-Z]/;
const generic = /^(tags?|viral|trending|reels|shorts|giggles|funny|comedy|india|pakistan)$/i;
const isTags = (l: string) => (l.match(/[\p{L}\p{N}]+/gu) || []).every(w => camel.test(w) || generic.test(w));

// The middle of the post stays: only its first line and its tags are replaced.
export function rewrite(current: string, title: string, tags: string) {
  const known = new Set(words(title));
  const body = current.split('\n').map(l => l.trim()).filter(Boolean).slice(1)
    .filter(l => !l.startsWith('#'))
    .map(l => l.replace(/#[\p{L}\p{N}_]+/gu, '').trim())
    .filter(l => {
      const own = words(l);
      return !isTags(l) && own.filter(w => known.has(w)).length < own.length * 0.7;
    });
  return [title, ...body, tags].join('\n\n');
}

export async function suggestion(id: string) {
  const all = (await import('./suggestions.json')).default as unknown as Record<string, [string, string] | undefined>;
  return all[id];
}
