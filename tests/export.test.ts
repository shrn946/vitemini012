import test from 'node:test';
import assert from 'node:assert/strict';
import { workbook } from '../src/export.ts';
import JSZip from 'jszip';
test('Excel preserves large IDs and writes titles as escaped text', async () => {
  const result = await workbook([['id', 'title', 'views'], ['1234567890123456789', '=A1 & <B>', 0]]);
  const zip = await JSZip.loadAsync(await result.arrayBuffer());
  const sheet = await zip.file('xl/worksheets/sheet1.xml')!.async('text');
  assert.match(sheet, /1234567890123456789/);
  assert.match(sheet, /&amp; &lt;B&gt;/);
  assert.match(sheet, /<v>0<\/v>/);
  assert.doesNotMatch(sheet, /<f>/);
});
