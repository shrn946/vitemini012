// The website's title, description and tags of a video, edited under Facebook Videos in the admin app.
export type Text = [title: string, description: string, tags: string];
export const tagList = (s: string) => [...new Set(s.split(/[\s,]+/).map(t => t.replace(/^#+/, '')).filter(Boolean).map(t => '#' + t))];
// What a person typed, tidied up, or an error that says what to change.
export function check(input: unknown): Text {
  const { title, description, tags } = (input || {}) as Record<string, unknown>;
  const [name, about] = [title, description].map(v => String(v ?? '').replace(/\s+/g, ' ').trim());
  if (!name) throw Error('Write a title.');
  if (name.length > 200) throw Error('The title is too long. Use up to 200 characters.');
  if (about.length > 1000) throw Error('The description is too long. Use up to 1,000 characters.');
  const list = tagList(String(tags ?? ''));
  if (list.some(t => !/^#[\p{L}\p{M}\p{N}_]+$/u.test(t))) throw Error('Tags can have letters, numbers and _ only.');
  if (list.length > 30) throw Error('Use up to 30 tags.');
  return [name, about, list.join(' ')];
}
export const join = (t: string[]) => t.filter(Boolean).join('\n\n');
// The other way round: the first line is the title, words with # are the tags, and the rest is the description.
export function split(message: string): Text {
  const tag = /#[\p{L}\p{M}\p{N}_]+/gu;
  const [title = '', ...rest] = message.replace(tag, '').split('\n').map(l => l.trim()).filter(Boolean);
  return [title, rest.join(' '), [...new Set(message.match(tag) || [])].join(' ')];
}
