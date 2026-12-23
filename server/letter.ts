import { clean, coverPath, cut } from './seo.js';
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
