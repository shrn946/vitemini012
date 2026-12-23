import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rewrite } from '../src/suggest';

test('a suggestion replaces the title and tags and keeps the rest', () => {
  assert.equal(rewrite('Old title 😂\n\nEnd mein reaction dekhna!\n\n#Viral #Kids DesiComedy AIAnimation', 'New title', '#Chai'), 'New title\n\nEnd mein reaction dekhna!\n\n#Chai');
  assert.equal(rewrite(', \nNaam Dil Par Nahi!\n\nTags:\n#A', 'Naam Dil Par Nahi, Papers Par', '#B'), 'Naam Dil Par Nahi, Papers Par\n\n#B');
  assert.equal(rewrite('Old\n\nTrendingReels\nViral Trending 😂\nBas dekho', 'New', '#B'), 'New\n\nBas dekho\n\n#B');
  assert.equal(rewrite('', 'New title', '#Chai'), 'New title\n\n#Chai');
});
test('every stored suggestion has one title line and real hashtags', () => {
  const all = Object.entries<string[]>(JSON.parse(readFileSync('src/suggestions.json', 'utf8')));
  assert.ok(all.length > 1000);
  assert.equal(new Set(all.map(([, s]) => s[0])).size, all.length);
  for (const [id, [title, tags]] of all) {
    assert.match(id, /^\d+(_\d+)?$/);
    assert.ok(title && !/[\n#]/.test(title), id);
    assert.match(tags, /^#\w+( #\w+)+$/, id);
  }
});
