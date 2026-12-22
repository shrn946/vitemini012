import { dhash, findMatches } from './match';
self.onmessage = async ({
  data: d
}) => {
  const reply = (result: unknown) => postMessage({
    id: d.requestId,
    result
  });
  try {
    if (d.locals) {
      reply(findMatches(d.locals, d.posts, d.links, d.settings));
      return;
    }
    const hash = d.file ? Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await d.file.arrayBuffer())), b => b.toString(16).padStart(2, '0')).join('') : undefined;
    const frames = d.pixels.map(dhash);
    let audio;
    if (d.samples?.length >= 64) {
      const a: Float32Array = d.samples,
        n = Math.floor(a.length / 64);
      const energy = Array.from({
        length: 64
      }, (_, i) => {
        let sum = 0;
        for (let j = i * n; j < (i + 1) * n; j += 4) sum += a[j] ** 2;
        return Math.sqrt(sum / n);
      });
      const peak = Math.max(...energy);
      if (peak > .001) audio = energy.map(e => Math.round(e / peak * 100) / 100);
    }
    reply({
      hash,
      frames,
      audio
    });
  } catch {
    reply({
      error: 'Fingerprint processing failed'
    });
  }
};
