import { forget } from '../server/cached.js';
import { z } from 'zod';
import { active, admin, connection, env, fail, graph, required, seal, send, store, writes, type Req, type Res } from '../server/core.js';
import { sync } from '../server/meta.js';
import { oldPictures } from '../server/pictures.js';
import { check, join, split } from '../server/text.js';
import { analyze, drafts, ideas } from '../server/ai.js';
import { find } from '../server/find.js';
import * as mail from '../server/mail.js';
import * as talk from '../server/comments.js';
import * as shares from '../server/shares.js';
import { cancel, confirm, control, direct, enqueue, release } from '../server/queue.js';
const number = z.number().nonnegative().optional();
const str = z.string().max(16000).optional();
const archive = z.object({
  post: z.string().regex(/^(\d+(_\d+)?)?$/),
  video: z.string().regex(/^\d*$/),
  title: str,
  description: str,
  name: str,
  language: str,
  category: str,
  type: str,
  url: z.string().regex(/^https:\/\/(www\.|m\.)?facebook\.com\//).optional(),
  published: z.string().datetime().optional(),
  thumb: z.string().regex(/^(https:\/\/|data:image\/jpeg;base64,)/).max(150000).optional(),
  width: number,
  height: number,
  duration: number,
  views: number,
  reach: number,
  reactions: number,
  likes: number,
  comments: number,
  shares: number,
  watch: number,
  avgWatch: number,
  hash: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  frames: z.array(z.string().regex(/^[01]{64}$/)).max(5).optional(),
  audio: z.array(z.number()).max(64).optional()
});
export default async function manage(req: Req, res: Res) {
  try {
    if (req.method !== 'POST' || !req.headers.authorization?.startsWith('Bearer ')) return send(res, {}, 401);
    const {
      data: {
        user
      }
    } = await admin().auth.getUser(req.headers.authorization.slice(7));
    if (!user) return send(res, {}, 401);
    const b = req.body,
      s = store(user.id);
    // Visitors can have accounts too. Only the operator may reach anything below.
    const operator = user.app_metadata?.role === 'admin' || !!(await s.get('facebook_connections'));
    if (b.action === 'whoami') return send(res, { admin: operator });
    if (!operator) return send(res, { error: 'This account has no admin access.' }, 403);
    switch (b.action) {
      // Views for the public website, which shows them to the admin only. Visitors' data never carries them.
      case 'views':
        {
          const views: Record<string, number> = {};
          for (let from = 0; ; from += 1000) {
            const { data, error } = await admin().from('facebook_posts').select('id,views:data->views').eq('owner', user.id).eq('data->>source', 'Graph').order('id').range(from, from + 999);
            if (error) throw Error('Database read failed');
            for (const row of data as { id: string; views: unknown }[]) if (typeof row.views === 'number') views[row.id] = row.views;
            if (data.length < 1000) return send(res, { views });
          }
        }
      case 'status':
        {
          // Without its key (as on localhost) the stored connection cannot be read, but the rest still works.
          const c = env.TOKEN_ENCRYPTION_KEY && (await s.get('facebook_connections')) ? await connection(s) : null;
          return send(res, {
            pages: c?.pages.map(({
              name,
              id
            }: any) => ({
              name,
              id
            })),
            selected: c?.selected,
            expires: c?.expires,
            granted: c?.granted,
            writes: env.ENABLE_META_WRITES === 'true' && env.VERCEL_ENV !== 'preview',
            configured: Object.fromEntries(['META_APP_ID', 'META_APP_SECRET', 'META_GRAPH_API_VERSION', 'TOKEN_ENCRYPTION_KEY', 'META_REDIRECT_URI', 'APP_URL', 'CRON_SECRET', 'GEMINI_API_KEY', 'ANTHROPIC_API_KEY', 'OPENAI_API_KEY', 'TINYFISH_API_KEY', 'RESEND_API_KEY'].map(k => [k, !!env[k]]))
          });
        }
      case 'connect':
        {
          const c = await connection(s).catch(() => null);
          // Asked for only when wanted: Facebook rejects the whole login if the app is not set up for it.
          const comment = b.comments === true || c?.granted?.includes('pages_manage_engagement');
          const state = seal({
            owner: user.id,
            expires: Date.now() + 600000
          });
          await s.put('facebook_connections', {
            state
          }, 'oauth');
          res.setHeader('Set-Cookie', 'mg_state=' + state + '; Path=/api/callback; HttpOnly; Secure; SameSite=Lax; Max-Age=600');
          return send(res, {
            url: 'https://www.facebook.com/' + required('META_GRAPH_API_VERSION') + '/dialog/oauth?' + new URLSearchParams({
              client_id: required('META_APP_ID'),
              redirect_uri: required('META_REDIRECT_URI'),
              state,
              ...(b.comments === true ? { auth_type: 'rerequest' } : {}),
              scope: 'pages_show_list,pages_read_engagement,pages_read_user_content,pages_manage_posts,read_insights,business_management' + (comment ? ',pages_manage_engagement' : '')
            })
          });
        }
      case 'select':
        {
          const c = await connection(s),
            page = c.pages.find((p: any) => p.id === b.id);
          if (!page) throw Error('Invalid Page');
          await s.put('facebook_connections', {
            secret: seal({
              ...c,
              selected: page.id
            })
          }, 'main');
          await s.put('facebook_pages', {
            name: page.name
          }, page.id);
          return send(res, {
            ok: true
          });
        }
      case 'disconnect':
        {
          const {
            error
          } = await s.db.from('facebook_connections').delete().eq('owner', user.id);
          if (error) throw error;
          return send(res, {
            ok: true
          });
        }
      case 'test':
        {
          const p = await active(s);
          return send(res, await graph(p.id, p.access_token, {
            fields: 'id,name'
          }));
        }
      case 'sync':
        return send(res, await sync(s, z.enum(['latest', 'all', 'stats']).parse(b.mode), z.string().max(4096).optional().parse(b.cursor)));
      case 'sync-pictures':
        return send(res, await oldPictures(s, Date.now() + 25000, b.restart === true));
      case 'thumbnail':
        {
          const id = z.string().max(256).parse(b.id),
            p = (await s.get('facebook_posts', id))?.data;
          if (!p) throw Error('Missing post');
          await s.put('facebook_posts', {
            ...p,
            frames: z.array(z.string().regex(/^[01]{64}$/)).length(1).parse(b.frames)
          }, id);
          return send(res, {
            ok: true
          });
        }
      case 'import':
        {
          const v = archive.parse(b.record);
          if (!v.post && !v.video && !v.hash) throw Error('Invalid archive record');
          const id = v.post || 'archive-' + (v.video || v.hash);
          const old = (await s.get('facebook_posts', id))?.data;
          await s.put('facebook_posts', old?.source === 'Graph' ? {
            ...v,
            ...old
          } : {
            ...old,
            ...v,
            source: 'Archive'
          }, id);
          return send(res, {
            id
          });
        }
      // The title, description and tags on the website and, when asked, on Facebook too.
      case 'text':
        {
          const page = await active(s),
            id = z.string().regex(/^\d+_\d+$/).parse(b.id),
            web = check(b);
          const find = async () => {
            const post = (await s.get('facebook_posts', id))?.data;
            if (!post || post.source !== 'Graph' || post.page !== page.id || post.deleted) throw Error('Invalid Page post');
            return post;
          };
          let post = await find();
          if (b.facebook === true) {
            writes();
            const message = join(web),
              result = await graph(id, page.access_token, { message }, 'POST');
            if (result !== true && !result.success) throw Error('Cannot verify edit');
            post = { ...await find(), description: message };
          }
          await s.put('facebook_posts', { ...post, web }, id);
          return send(res, { ok: true });
        }
      case 'edit':
      case 'delete':
        {
          writes();
          const page = await active(s),
            id = z.string().regex(/^\d+_\d+$/).parse(b.id);
          const original = (await s.get('facebook_posts', id))?.data;
          if (!original || original.source !== 'Graph' || original.page !== page.id || !id.startsWith(page.id + '_') || b.confirm !== id || original.deleted) throw Error('Invalid Page post');
          if (b.action === 'delete') {
            const settings = (await s.get('app_settings'))?.data;
            if ((await s.get('protected_videos', id)) || original.views > (settings?.protect ?? 100000)) throw Error('Protected post');
            const result = await graph(id, page.access_token, {}, 'DELETE');
            if (result !== true && !result.success) throw Error('Cannot verify deletion');
            await s.put('deleted_history', original, id);
            await s.put('facebook_posts', {
              ...original,
              deleted: true
            }, id);
            await forget([id]);
          } else {
            const message = z.string().min(1).max(5000).parse(b.message);
            const result = await graph(id, page.access_token, {
              message
            }, 'POST');
            if (result !== true && !result.success) throw Error('Cannot verify edit');
            // The website shows the new text as well.
            const web = split(message);
            await s.put('facebook_posts', {
              ...original,
              description: message,
              ...(web[0] ? { web } : {})
            }, id);
          }
          return send(res, {
            ok: true
          });
        }
      case 'ai':
        return send(res, await analyze(s, b));
      case 'draft':
        return send(res, await drafts(b));
      case 'ideas':
        return send(res, await ideas(b));
      case 'find':
        return send(res, await find(b));
      case 'comments':
        return send(res, await talk.comments(s, b));
      case 'comment':
        return send(res, await talk.publish(s, b));
      case 'comment-log':
        return send(res, await talk.log(s, b));
      case 'comment-stats':
        return send(res, await talk.stats(s));
      case 'shares':
        return send(res, await shares.list(s));
      case 'share-groups':
        return send(res, await shares.saveGroups(s, b));
      case 'share-save':
        return send(res, await shares.save(s, b));
      case 'share-sent':
        return send(res, await shares.sent(s, b));
      case 'share-delete':
        return send(res, await shares.remove(s, b));
      case 'subscribers':
        return send(res, await mail.subscribers(s));
      case 'subscriber-delete':
        return send(res, await mail.removeSubscriber(s, b));
      case 'mail-preview':
        return send(res, await mail.preview(s, b));
      case 'mail-test':
        return send(res, await mail.test(s, b, user.email));
      case 'mail-send':
        return send(res, await mail.sendAll(s, b));
      case 'upload':
        return send(res, await direct(s, b));
      case 'upload-check':
        return send(res, await confirm(s, b));
      case 'upload-release':
        return send(res, await release(s, b));
      case 'upload-cancel':
        return send(res, await cancel(s, b));
      case 'enqueue':
        return send(res, await enqueue(s, b));
      case 'control':
        return send(res, await control(s, b));
      default:
        throw Error('Invalid action');
    }
  } catch (e) {
    fail(res, e instanceof z.ZodError ? Error('Invalid request fields') : e);
  }
}
