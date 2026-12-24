import test from 'node:test';
import assert from 'node:assert/strict';
import { linkFor } from '../src/LinkMaker.tsx';
test('makes links that Google Analytics can read, only to the own website', () => {
  assert.equal(linkFor('/videos', 'facebook', 'comment', ' Eid 2027! '), 'https://theminigiggles.com/videos?utm_source=facebook&utm_medium=social&utm_campaign=comment-eid-2027');
  assert.equal(linkFor('https://www.theminigiggles.com/video/a-1?fbclid=x', 'tiktok', 'profile', ''), 'https://theminigiggles.com/video/a-1?utm_source=tiktok&utm_medium=social&utm_campaign=profile');
  assert.equal(linkFor('https://example.com/', 'facebook', 'post', ''), '');
});
