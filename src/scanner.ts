import { db } from './data';
import type { Clip } from './match';
export const media = /\.(mp4|mov|webm|m4v|ogg|ogv|mkv|avi)$/i;
export type Directory = FileSystemDirectoryHandle & {
  values(): AsyncIterable<Directory | FileSystemFileHandle>;
  requestPermission(): Promise<string>;
};
export type Control = {
  paused: boolean;
  cancelled: boolean;
};
export async function checkpoint(control: Control) {
  while (control.paused && !control.cancelled) await new Promise(r => setTimeout(r, 150));
  if (control.cancelled) throw Error('Cancelled');
}
const cache = new Promise<IDBDatabase>((resolve, reject) => {
  const r = indexedDB.open('giggles', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('files');
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => reject(r.error);
});
export async function cached(key: string, value?: unknown): Promise<any> {
  const store = (await cache).transaction('files', 'readwrite').objectStore('files');
  const r = value === undefined ? store.get(key) : store.put(value, key);
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
let worker: Worker | undefined;
let requestId = 0;
const pending = new Map<number, {
  resolve: (result: unknown) => void;
  reject: (e: Error) => void;
}>();
export function runWorker(data: object): Promise<any> {
  if (!worker) {
    worker = new Worker(new URL('./worker.ts', import.meta.url), {
      type: 'module'
    });
    worker.onmessage = ({
      data: {
        id,
        result
      }
    }) => {
      const job = pending.get(id);
      pending.delete(id);
      if (result.error) job?.reject(Error(result.error));else job?.resolve(result);
    };
    worker.onerror = () => {
      worker?.terminate();
      worker = undefined;
      for (const job of pending.values()) job.reject(Error('Worker failed'));
      pending.clear();
    };
  }
  return new Promise((resolve, reject) => {
    ++requestId;
    worker!.postMessage({
      ...data,
      requestId
    });
    pending.set(requestId, {
      resolve,
      reject
    });
  });
}
function wait(v: HTMLVideoElement, name: string) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Video timed out')), 15000);
    v.addEventListener(name, () => {
      clearTimeout(timer);
      resolve();
    }, {
      once: true
    });
    v.onerror = () => {
      clearTimeout(timer);
      reject(Error('Unsupported or damaged video'));
    };
  });
}
function frame(v: CanvasImageSource, w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(v, 0, 0, w, h);
  return {
    pixels: () => ctx.getImageData(0, 0, w, h).data,
    jpeg: () => canvas.toDataURL('image/jpeg', .72)
  };
}
export async function thumbnail(url: string) {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.src = url;
  await image.decode();
  return (await runWorker({
    pixels: [frame(image, 9, 8).pixels()]
  })).frames;
}
// Five pictures from the video, large enough for a cover, and the first of them that is not dark, blank or faded.
export async function stills(url: string) {
  const v = document.createElement('video');
  try {
    v.muted = true;
    v.preload = 'auto';
    v.src = url;
    await wait(v, 'loadeddata');
    const scale = Math.min(1, 1080 / Math.min(v.videoWidth, v.videoHeight));
    const images: string[] = [];
    const contrasts: number[] = [];
    for (const t of [.1, .3, .5, .7, .9]) {
      v.currentTime = v.duration * t;
      await wait(v, 'seeked');
      const p = frame(v, 32, 32).pixels(),
        light = Array.from({ length: 1024 }, (_, i) => p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11);
      const mean = light.reduce((a, b) => a + b) / 1024;
      contrasts.push(light.reduce((a, b) => a + (b - mean) ** 2, 0));
      images.push(frame(v, Math.round(v.videoWidth * scale), Math.round(v.videoHeight * scale)).jpeg());
    }
    return { images, best: contrasts.findIndex(c => c >= Math.max(...contrasts) * .5) };
  } finally {
    v.removeAttribute('src');
    v.load();
  }
}
export async function inspect(file: File, analysis = false) {
  const v = document.createElement('video'),
    url = URL.createObjectURL(file);
  try {
    v.muted = true;
    v.preload = 'auto';
    v.src = url;
    await wait(v, 'loadeddata');
    const {
      duration,
      videoWidth: width,
      videoHeight: height
    } = v;
    if (!width || !height || !Number.isFinite(duration) || !duration) throw Error('Invalid video');
    const images: string[] = [],
      pixels = [];
    for (const t of [.1, .3, .5, .7, .9]) {
      v.currentTime = duration * t;
      await wait(v, 'seeked');
      pixels.push(frame(v, 9, 8).pixels());
      const w = Math.min(width, analysis ? 480 : 128);
      images.push(frame(v, w, Math.round(w * height / width)).jpeg());
    }
    let samples;
    if (file.size < 40000000 && duration < 120) try {
      const ctx = new OfflineAudioContext(1, 1, 16000);
      samples = (await ctx.decodeAudioData(await file.arrayBuffer())).getChannelData(0);
    } catch {/* Audio decoding varies by browser. */}
    return {
      duration,
      width,
      height,
      ratio: width / height,
      images,
      ...(await runWorker({
        file,
        pixels,
        samples
      }))
    };
  } finally {
    v.removeAttribute('src');
    v.load();
    URL.revokeObjectURL(url);
  }
}
export async function collect(dir: Directory, recursive: boolean, control: Control, path = ''): Promise<[string, FileSystemFileHandle][]> {
  const entries: [string, FileSystemFileHandle][] = [];
  for await (const h of dir.values()) {
    await checkpoint(control);
    if (h.kind === 'directory') {
      if (recursive) entries.push(...(await collect(h as Directory, recursive, control, path + h.name + '/')));
    } else if (media.test(h.name)) entries.push([path + h.name, h]);
  }
  return entries;
}
export const files = new Map<string, File | FileSystemFileHandle>();
export async function getFile(id: string, owner: string) {
  const h = files.get(id) || (await cached(owner + '/handle/' + id));
  if (!h) throw Error('Reconnect your folder to access this file.');
  if (h instanceof File) return h;
  if ((await h.requestPermission()) !== 'granted') throw Error('Folder access denied');
  return h.getFile() as Promise<File>;
}
export async function scan(entries: [string, File | FileSystemFileHandle][], folder: string, owner: string, existing: Clip[], control: Control, progress: (n: number, total: number) => void, recursive: boolean, thumbs: boolean) {
  const batch = new Map<string, Clip>();
  async function flush() {
    if (!batch.size) return;
    const { error } = await db.from('local_videos').upsert(
      Array.from(batch, ([id, data]) => ({ id, data }))
    );
    if (error) throw error;
    batch.clear();
  }
  const byId = new Map(existing.map(v => [v.id, v]));
  const old = existing.filter(v => v.folder === folder && (recursive || !v.path.includes('/')));
  const paths = new Set(entries.map(([p]) => p)),
    byPath = new Map(old.map(v => [v.path, v]));
  // Prefer an active row when an older, replaced file shares its path.
  for (const v of old) if (!v.missing) byPath.set(v.path, v);
  const gone = new Set(old.filter(v => !paths.has(v.path) && !v.missing));
  let n = 0,
    failures = 0;
  progress(n, entries.length);
  for (const [path, h] of entries) {
    await checkpoint(control);
    const file = h instanceof File ? h : await h.getFile(),
      key = owner + '/' + folder + '/' + path;
    let item = await cached(key);
    if (!item || item.modified !== file.lastModified || item.size !== file.size || !item.thumb && thumbs || item.error) {
      let meta;
      try {
        const {
          images,
          ...rest
        } = await inspect(file);
        meta = {
          ...rest,
          thumb: thumbs ? images[2] : undefined
        };
      } catch {
        failures++;
        meta = {
          ...(await runWorker({
            file,
            pixels: []
          })),
          error: 'Cannot decode'
        };
      }
      item = {
        ...meta,
        path,
        name: file.name,
        folder,
        modified: file.lastModified,
        size: file.size
      };
      await cached(key, item);
    }
    const prev = byPath.get(path);
    const rename = prev?.hash === item.hash ? undefined : [...gone].find(v => v.hash && v.hash === item.hash);
    const id = (prev?.hash === item.hash ? prev?.id : rename?.id) || (item.id && (!byId.has(item.id) || byId.get(item.id)?.path === path) ? item.id : crypto.randomUUID());
    if (rename && rename.id === id) gone.delete(rename);
    if (prev && prev.id !== id) gone.add(prev);
    files.set(id, h);
    if (!(h instanceof File)) await cached(owner + '/handle/' + id, h);
    if (!thumbs) delete item.thumb;
    await cached(key, {
      ...item,
      id
    });
    if (!prev || prev.missing || prev.id !== id || prev.modified !== file.lastModified || !!item.thumb !== !!prev.thumb) batch.set(id, {
      ...item,
      id,
      missing: false
    });
    if (batch.size >= 20) await flush();
    n++;
    if (n % 5 === 0 || n === entries.length) progress(n, entries.length);
  }
  await checkpoint(control);
  await flush();
  for (const v of gone) {
    batch.set(v.id, { ...v, missing: true });
    if (batch.size >= 20) await flush();
  }
  await flush();
  return failures;
}
