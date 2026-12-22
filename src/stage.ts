import { db } from './data';
export async function stage(path: string, file: File, progress: (message: string) => void, signal: AbortSignal) {
  const {
    data: {
      session
    }
  } = await db.auth.getSession();
  if (!session) throw Error('Sign in before staging.');
  const url = import.meta.env.VITE_SUPABASE_URL.replace(/\/$/, '') + '/storage/v1/object/staging/' + path;
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('POST', url);
    request.setRequestHeader('Authorization', 'Bearer ' + session.access_token);
    request.setRequestHeader('apikey', import.meta.env.VITE_SUPABASE_ANON_KEY);
    request.setRequestHeader('Content-Type', file.type || 'video/mp4');
    request.upload.onprogress = e => {
      if (e.lengthComputable) progress('Staging · ' + Math.floor(e.loaded / e.total * 100) + '%');
    };
    request.onload = () => request.status >= 200 && request.status < 300 ? resolve() : reject(Error('Staging failed. Check bucket policies, size and file type.'));
    request.onerror = () => reject(Error('Staging connection interrupted'));
    request.onabort = () => reject(Error('Staging cancelled'));
    signal.addEventListener('abort', () => request.abort(), {
      once: true
    });
    request.send(file);
  });
}
