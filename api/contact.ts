import { checkBotId } from 'botid/server';
import { admin, send, type Req, type Res } from '../server/core.js';
import { contact } from '../server/mail.js';

// The form on the Contact page. It sends the message to our own inbox and keeps no copy of it.
export default async function handler(req: Req, res: Res) {
  if (req.method !== 'POST') return send(res, { error: 'Use the form on the Contact page.' }, 405);
  try {
    // Vercel's invisible check. If the check itself fails, the message still goes on: the daily limits hold either way.
    const { isBot } = await checkBotId().catch(e => (console.error('bot check', e), { isBot: false }));
    if (isBot) return send(res, { error: 'We could not check that you are a person. Please reload the page and try again, or write to hello@theminigiggles.com.' }, 403);
    const result = await contact(admin, req.body);
    if (result === 'sent') return send(res, { ok: true });
    if (result === 'invalid') return send(res, { error: 'Please check your name, email address and message.' }, 400);
    send(res, { error: 'We got a lot of messages today, so the form is taking a break. Please write to hello@theminigiggles.com instead.' }, 429);
  } catch (e) {
    console.error('contact form', e);
    send(res, { error: 'Your message was not sent. Please try again, or write to hello@theminigiggles.com.' }, 503);
  }
}
