import { graph } from './core.js';

// The picture saved with a video is often only 160 pixels wide, too small for Google and for shared links.
// Facebook keeps larger copies of it, which are asked for here.
type Size = { width?: number; address?: string; chosen?: boolean };
const enough = 600;

// The smallest copy that is wide enough, so pages do not load more than they need; otherwise the widest one.
// A cover chosen by hand goes before the frames Facebook picked by itself.
export function fitting(sizes: Size[]) {
  const real = sizes.filter(s => s.address && s.width), chosen = real.filter(s => s.chosen);
  const from = (chosen.length ? chosen : real).sort((a, b) => a.width! - b.width!);
  return (from.find(s => s.width! >= enough) || from.at(-1))?.address;
}

export async function largerCover(video: string, token: string) {
  const thumbnails: Size[] = await graph(video, token, { fields: 'thumbnails{uri,width,is_preferred}' })
    .then(r => (r.thumbnails?.data || []).map((t: any) => ({ width: t.width, address: t.uri, chosen: t.is_preferred })), () => []);
  // Without a preferred one they are just frames of the video, so the copies of the cover are tried first.
  if (thumbnails.some(t => t.chosen)) return fitting(thumbnails);
  const formats: Size[] = await graph(video, token, { fields: 'format' })
    .then(r => (r.format || []).map((f: any) => ({ width: f.width, address: f.picture })), () => []);
  return fitting(formats) || fitting(thumbnails);
}
