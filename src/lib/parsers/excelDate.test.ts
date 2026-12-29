import JSZip from 'jszip';
import { expect, it } from 'vitest';

import { excelDate, isDateFormat } from './excelDate';
import { parseXlsxSheets } from './parseXlsx';

function workbookBlob(bytes: ArrayBuffer): Blob {
  const blob = new Blob([bytes]);
  return Object.assign(blob, {
    arrayBuffer: async () => bytes,
    slice: (start: number, end: number) => workbookBlob(bytes.slice(start, end)),
  });
}

const dates = ['30.12.1899', '01.01.1970', '01.01.1970', '25569'];
const values = [0, 25569, 25569.8, 25569];

it('formats only date cells in XLSX including custom formats', async () => {
  const book = new JSZip();
  book.file('xl/styles.xml', '<styleSheet><numFmts><numFmt numFmtId="165" formatCode="dd.mm.yyyy"/></numFmts><cellXfs><xf numFmtId="14"/><xf numFmtId="165"/><xf numFmtId="0"/></cellXfs></styleSheet>');
  const cells = values.map((value, index) =>
    '<c r="' + 'ABCD'[index] + '1" s="' + [0, 0, 1, 2][index] + '"><v>' + value + '</v></c>',
  );
  book.file('xl/worksheets/sheet1.xml', '<worksheet><sheetData><row>' + cells.join('') + '</row></sheetData></worksheet>');
  const data = workbookBlob(await book.generateAsync({ type: 'arraybuffer' }));
  expect((await parseXlsxSheets(data, { maxRows: 1 }))[0].rows).toEqual([dates]);
});

it('reads dates and an unformatted number from an OLE/BIFF workbook', async () => {
  const bytes = new Uint8Array(2048);
  const view = new DataView(bytes.buffer);
  bytes.set([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
  bytes[0x1e] = 9;
  bytes.fill(255, 0x4c, 512);
  view.setUint32(0x4c, 1, true);
  bytes.set(new TextEncoder().encode('Workbook'.split('').join('\0')), 512);
  bytes[512 + 64] = 18;
  bytes[512 + 66] = 2;
  bytes[512 + 0x74] = 2;
  bytes[512 + 0x78] = 105;
  bytes.fill(255, 1024, 1536);
  bytes.set([0xe0, 0, 4, 0, 0, 0, 14, 0, 0xe0, 0, 4, 0, 0, 0, 0, 0], 1536);
  bytes.set([0x85, 0, 9, 0, 29, 0, 0, 0, 0, 0, 1, 0, 65], 1552);
  values.forEach((value, index) => {
    const offset = 1565 + index * 18;
    bytes.set([3, 2, 14, 0, 0, 0, index, 0, Number(index === 3), 0], offset);
    view.setFloat64(offset + 10, value, true);
  });
  bytes.set([10, 0, 0, 0], 1637);
  expect((await parseXlsxSheets(workbookBlob(bytes.buffer), { maxRows: 1 }))[0].rows).toEqual([dates]);
});

it('does not treat quoted units as dates and keeps invalid serials readable', () => {
  expect(isDateFormat('[Red]0.00 "days"')).toBe(false);
  expect(excelDate(NaN)).toBe('NaN');
});
