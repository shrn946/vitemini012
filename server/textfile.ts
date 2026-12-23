// Reads and writes server/texts.ts, for the Video SEO page of the local app (vite.config.ts).
export type Text = [title: string, description: string, tags: string];
export type Texts = Record<string, Text>;
const head = '// The website\'s own title, description and tags for a video, by its Facebook id. Edit them on the Video SEO page of the local app.\n// A video that is not here shows its Facebook text. Facebook itself is never changed from here.\nexport const texts: Record<string, [title: string, description: string, tags: string]> = ';
// One video per line, so a change to one video is one changed line in git.
export const format = (all: Texts) => head + '{\n' + Object.entries(all).map(([id, t]) => JSON.stringify(id) + ': ' + JSON.stringify(t)).join(',\n') + '\n};\n';
export const parse = (file: string): Texts => JSON.parse(file.slice(file.indexOf('= {') + 2, file.lastIndexOf('}') + 1));
export const tagList = (s: string) => [...new Set(s.split(/[\s,]+/).map(t => t.replace(/^#+/, '')).filter(Boolean).map(t => '#' + t))];
// What a person typed, tidied up, or an error that says what to change.
export function check(input: unknown): Text {
  const { title, description, tags } = (input || {}) as Record<string, unknown>;
  const [name, about] = [title, description].map(v => String(v ?? '').replace(/\s+/g, ' ').trim());
  if (!name) throw Error('Write a title.');
  if (!about) throw Error('Write a description.');
  if (name.length > 120) throw Error('The title is too long. Use up to 120 characters.');
  if (about.length > 500) throw Error('The description is too long. Use up to 500 characters.');
  const list = tagList(String(tags ?? ''));
  if (list.some(t => !/^#[\p{L}\p{M}\p{N}_]+$/u.test(t))) throw Error('Tags can have letters, numbers and _ only.');
  if (list.length > 10) throw Error('Use up to 10 tags.');
  return [name, about, list.join(' ')];
}
// The videos whose line differs from what is on GitHub, from "git diff".
export const changed = (diff: string) => [...new Set([...diff.matchAll(/^[+-]"(\d+_\d+)": /gm)].map(m => m[1]))];
