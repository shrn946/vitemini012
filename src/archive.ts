import { call } from './data';
import { inspect, media, thumbnail, checkpoint, type Control } from './scanner';
import type JSZip from 'jszip';
export function csv(text: string) {
  const rows: string[][] = [];
  let quoted = false,
    value = '',
    row: string[] = [];
  for (let i = 0; i <= text.length; i++) {
    const ch = text[i] ?? '\n';
    if (ch === '"') {
      if (quoted && text[i + 1] === '"') {
        value += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (ch === ',' || ch === '\n')) {
      row.push(value.trim());
      value = '';
      if (ch === '\n') {
        rows.push(row);
        row = [];
      }
    } else value += ch;
  }
  return rows.slice(1).map(r => Object.fromEntries(rows[0].map((k, i) => [k, r[i]])));
}
export function extract(input: any): any[] {
  if (!input || typeof input !== 'object') return [];
  if (Array.isArray(input)) return input.flatMap(extract);
  const v = Object.fromEntries(Object.entries(input).map(([k, v]) => [k.toLowerCase().replace(/[ _-]/g, ''), v])) as any;
  if (v.attachments) return v.attachments.flatMap((a: any) => a.data?.flatMap((d: any) => extract({
    ...d.media,
    timestamp: v.timestamp,
    description: v.data?.[0]?.post,
    title: d.media?.title || v.title
  })) || []);
  if (!v.videoid && !v.postid && !v.id && !media.test(v.uri || '')) return Object.values(v).flatMap(extract);
  const date = v.published || v.publisheddate || v.createdtime || (v.timestamp ? Number(v.timestamp) * 1000 : undefined);
  const out: any = {
    title: v.title,
    description: v.description || v.message,
    post: String(v.postid || v.id || ''),
    video: String(v.videoid || ''),
    url: v.videourl || v.permalinkurl || v.url,
    thumb: v.thumbnail,
    uri: v.uri,
    published: date && !isNaN(+new Date(date)) ? new Date(date).toISOString() : undefined,
    language: v.language,
    category: v.category,
    type: v.contenttype || 'Archive video'
  };
  for (const k of ['views', 'reach', 'likes', 'reactions', 'comments', 'shares', 'duration', 'width', 'height', 'watch', 'avgWatch']) {
    const n = v[k.toLowerCase()];
    if (n !== '' && n != null && Number.isFinite(Number(n))) out[k] = Number(n);
  }
  return [out];
}
export async function importArchive(file: File, c: Control, progress: (n: number, t: number) => void) {
  let zip: JSZip | undefined;
  const items: any[] = [];
  function read(name: string, text: string) {
    items.push(...extract(/csv$/i.test(name) ? csv(text) : JSON.parse(text)));
  }
  if (/zip$/i.test(file.name)) {
    zip = await (await import('jszip')).default.loadAsync(file);
    for (const [name, f] of Object.entries(zip.files)) if (/\.(json|csv)$/i.test(name) && /posts|video|reel/i.test(name)) read(name, await f.async('string'));
  } else read(file.name, await file.text());
  if (!items.length) throw Error('No supported video records. Check archive format.');
  let n = 0;
  for (const v of items) {
    await checkpoint(c);
    const entry = zip && v.uri && zip.file(v.uri);
    if (entry && media.test(v.uri)) {
      const f = new File([await entry.async('blob')], v.uri);
      const {
        images,
        ...rest
      } = await inspect(f);
      Object.assign(v, rest, {
        thumb: images[2],
        name: v.uri.split('/').pop()
      });
    }
    if (!v.post && !v.video && !v.hash) continue;
    if (!v.frames && v.thumb?.startsWith('https://')) try {
      v.frames = await thumbnail(v.thumb);
    } catch {/* Cross-origin thumbnail unavailable. */}
    await call('import', {
      record: v
    });
    progress(++n, items.length);
  }
  return n;
}
