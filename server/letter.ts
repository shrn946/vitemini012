import { clean, coverPath, cut } from './seo.js';
// The small page behind the Unsubscribe link of the welcome email. It asks first, because mail scanners open every link.
export const leavePage = (state: 'ask' | 'done' | 'bad') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Unsubscribe | MiniGiggles</title></head><body style="margin:0;background:#fff4d6;font:18px/1.6 Arial,Helvetica,sans-serif;color:#3b1140;text-align:center"><main style="max-width:480px;margin:12vh auto 0;padding:0 20px">${{
  ask: '<h1>Stop our emails?</h1><p>You will no longer get emails from MiniGiggles.</p><form method="post"><button style="font:bold 18px Arial,Helvetica,sans-serif;padding:12px 28px;border:0;border-radius:99px;background:#3b1140;color:#fff;cursor:pointer">Unsubscribe</button></form>',
  done: '<h1>You are unsubscribed</h1><p>We removed your address from our list.</p>',
  bad: '<h1>This link does not work</h1><p>Open the link in the email again, or send us a message on Facebook.</p>'
}[state]}<p><a href="/" style="color:#b3245f">Go to MiniGiggles</a></p></main></body></html>`;
export type Card = { id: string; title: string; page?: string };
export const site = 'https://theminigiggles.com';
// Braces are written as codes too: Resend would read {{{…}}} as one of its own fields.
const safe = (s: string) => s.replace(/[&<>"'{}]/g, c => '&#' + c.charCodeAt(0) + ';');
const linked = (s: string) => s.split(/(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)'])/).map((part, i) => i % 2 ? `<a href="${safe(part)}" style="color:#b3245f">${safe(part)}</a>` : safe(part)).join('');
// The email as people get it. Mail apps need simple tables and styles written on each part.
export function letter(subject: string, text: string, cards: Card[], unsubscribe: string) {
  const parts = text.trim().split(/\n\s*\n/).map(p => `<p style="margin:0 0 16px">${linked(p.trim()).replace(/\n/g, '<br>')}</p>`).join('');
  const videos = cards.map(v => {
    const to = safe(site + (v.page || '/videos')), title = safe(cut(clean(v.title), 90));
    return `<tr><td width="96" style="padding:0 0 16px"><a href="${to}"><img src="${safe(site + coverPath(v.id))}" width="96" alt="" style="display:block;border:0;border-radius:10px"></a></td><td style="padding:0 0 16px 16px;vertical-align:middle"><a href="${to}" style="color:#3b1140;font-weight:bold;text-decoration:none">${title}</a><br><a href="${to}" style="color:#b3245f">Watch it</a></td></tr>`;
  }).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${safe(subject)}</title></head><body style="margin:0;background:#fff4d6">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff4d6"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;font:16px/1.6 Arial,Helvetica,sans-serif;color:#3b1140"><tr><td dir="auto" style="padding:28px 24px">
<p style="margin:0 0 20px"><a href="${site}" style="color:#3b1140;font-size:22px;font-weight:bold;text-decoration:none">MiniGiggles</a></p>
${parts}${videos && `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:8px">${videos}</table>`}
</td></tr></table>
<p style="max-width:560px;margin:16px auto 0;font:13px/1.6 Arial,Helvetica,sans-serif;color:#5d4a60">You get this email because this address was signed up at theminigiggles.com.<br><a href="${unsubscribe}" style="color:#5d4a60">Unsubscribe</a> · <a href="${site}/privacy" style="color:#5d4a60">Privacy policy</a></p>
</td></tr></table></body></html>`;
}
