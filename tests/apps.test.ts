import test from 'node:test';
import assert from 'node:assert/strict';
import { appLink } from '../src/apps.ts';
const chrome = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
test('Android opens the app and falls back to the website', () => {
  assert.equal(appLink('https://www.tiktok.com/@name', 'com.zhiliaoapp.musically', chrome),
    'intent://www.tiktok.com/@name#Intent;scheme=https;package=com.zhiliaoapp.musically;S.browser_fallback_url=https%3A%2F%2Fwww.tiktok.com%2F%40name;end');
});
test('other phones, computers and browsers inside apps keep the normal link', () => {
  for (const agent of ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', chrome + ' [FB_IAB/FB4A;FBAV/500.0]'])
    assert.equal(appLink('https://www.instagram.com/name/', 'com.instagram.android', agent), '');
});
