import type { Clip } from './match';
function xml(value: unknown) {
  return String(value ?? '').replace(/[\p{Cc}]/gu, ' ').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}
export async function workbook(rows: unknown[][]) {
  const zip = new (await import('jszip')).default();
  const schema = 'http://schemas.openxmlformats.org/',
    rels = schema + 'officeDocument/2006/relationships';
  const sheet = schema + 'spreadsheetml/2006/main';
  const types = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  zip.file('[Content_Types].xml', '<Types xmlns="' + schema + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + types + 'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="' + types + 'worksheet+xml"/></Types>');
  function relationship(type: string, target: string) {
    return '<Relationships xmlns="' + schema + 'package/2006/relationships"><Relationship Id="rId1" Type="' + rels + '/' + type + '" Target="' + target + '"/></Relationships>';
  }
  zip.file('_rels/.rels', relationship('officeDocument', 'xl/workbook.xml'));
  zip.file('xl/_rels/workbook.xml.rels', relationship('worksheet', 'worksheets/sheet1.xml'));
  zip.file('xl/workbook.xml', '<workbook xmlns="' + sheet + '" xmlns:r="' + rels + '"><sheets><sheet name="Videos" sheetId="1" r:id="rId1"/></sheets></workbook>');
  const body = rows.map((row, i) => '<row r="' + (i + 1) + '">' + row.map((v, j) => {
    const ref = String.fromCharCode(65 + j) + (i + 1);
    return '<c r="' + ref + '" ' + (typeof v === 'number' ? 't="n"><v>' + v + '</v>' : 't="inlineStr"><is><t>' + xml(v) + '</t></is>') + '</c>';
  }).join('') + '</row>').join('');
  zip.file('xl/worksheets/sheet1.xml', '<worksheet xmlns="' + sheet + '"><sheetData>' + body + '</sheetData></worksheet>');
  return zip.generateAsync({
    type: 'blob',
    mimeType: types + 'sheet',
    compression: 'DEFLATE'
  });
}
// A leading = + - or @ is made plain text, so a spreadsheet cannot run it as a formula.
export function toCsv(rows: unknown[][]) {
  return new Blob(['\ufeff', rows.map(row => row.map(v => '"' + String(v).replace(/^[\s]*[=+@-]/, "'$&").replaceAll('"', '""') + '"').join(',')).join('\r\n')], {
    type: 'text/csv;charset=utf-8'
  });
}
export function download(name: string, blob: Blob) {
  const a = document.createElement('a');
  a.download = name;
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export async function exportRows(videos: Clip[], excel: boolean) {
  const cols = ['id', 'name', 'title', 'description', 'published', 'duration', 'views', 'reach', 'likes', 'reactions', 'comments', 'shares', 'rate', 'confidence', 'seo', 'status', 'url'];
  const rows = [cols, ...videos.map(v => cols.map(k => v[k] ?? ''))];
  download('MiniGiggles.' + (excel ? 'xlsx' : 'csv'), excel ? await workbook(rows) : toCsv(rows));
}
