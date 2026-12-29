import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { Req, Res } from './core.js';

// Facebook's video server tells Google's crawlers to stay out (its robots.txt), so a video sent on to it is never seen by Google.
// They get the same file through our own address instead. Visitors are still sent to Facebook, which costs us no bandwidth.
export const isGoogle = (agent?: string) => /Googlebot|Google-InspectionTool/i.test(agent || '');

export async function relay(source: string, req: Req, res: Res) {
  const u = new URL(source);
  if (u.protocol !== 'https:' || !u.hostname.endsWith('.fbcdn.net')) throw Error('Not a Facebook video address');
  // Google may ask for one part of the file.
  const range = String(req.headers.range || '');
  const got = await fetch(u, { method: req.method === 'HEAD' ? 'HEAD' : 'GET', headers: /^bytes=\d*-\d*$/.test(range) ? { Range: range } : {}, signal: AbortSignal.timeout(50000), redirect: 'error' });
  if (![200, 206, 416].includes(got.status)) throw Error('Facebook did not send the video: ' + got.status);
  const headers: Record<string, string> = { 'Content-Type': got.headers.get('content-type') || 'video/mp4', 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, no-store', Vary: 'User-Agent' };
  for (const name of ['Content-Length', 'Content-Range']) {
    const value = got.headers.get(name);
    if (value) headers[name] = value;
  }
  res.writeHead(got.status, headers);
  if (!got.body) return void res.end();
  // The answer has begun, so a break on the way can only be cut off, not reported.
  await pipeline(Readable.fromWeb(got.body as Parameters<typeof Readable.fromWeb>[0]), res).catch(() => res.destroy());
}
