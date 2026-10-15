import { describe, expect, it } from 'vitest';

import { readDocx, readXlsx } from './office';
import { buildImagePdf, buildOfficeFile } from './officeExport';
import { parseDocBlocks, splitReply } from './officeReply';

const SAMPLE = ['# Акт', '', '**Важно**', '', '| Работа | Цена |', '| --- | --- |', '| Кладка | 1000 |'].join('\n');

function latin1(bytes: Uint8Array): string {
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return text;
}

describe('splitReply', () => {
  it('отделяет пояснение от файла и не трогает чужие блоки кода', () => {
    const split = splitReply(
      ['Поправил суммы.', '```ts', 'const a = 1', '```', '```aifile', 'name: акт.docx', '---', SAMPLE, '```'].join(
        '\n',
      ),
    );

    expect(split.pending).toBe(false);
    expect(split.commentary).toContain('Поправил суммы.');
    expect(split.commentary).toContain('```ts');
    expect(split.commentary).not.toContain('aifile');
    expect(split.files).toEqual([{ name: 'акт.docx', body: SAMPLE }]);
  });

  it('прячет незакрытый файл, пока ответ ещё стримится', () => {
    const split = splitReply('Сейчас.\n```aifile\nname: акт.docx\n---\n# Акт');

    expect(split.pending).toBe(true);
    expect(split.files).toEqual([]);
    expect(split.commentary).toBe('Сейчас.');
  });
});

describe('buildOfficeFile', () => {
  const blocks = parseDocBlocks(SAMPLE);

  it('собирает docx, который наш же разборщик читает обратно', async () => {
    const blob = await buildOfficeFile({ name: 'акт.docx', blocks }, 'docx');
    const text = await readDocx(new File([await blob.arrayBuffer()], 'акт.docx'));

    expect(text).toBe('Акт\nВажно\n| Работа | Цена |\n| Кладка | 1000 |');
  });

  it('собирает xlsx с числами, а не с markdown-разделителем', async () => {
    const blob = await buildOfficeFile({ name: 'смета.xlsx', blocks }, 'xlsx');
    const text = await readXlsx(new File([await blob.arrayBuffer()], 'смета.xlsx'));

    expect(text).toBe('Лист «смета»:\nАкт\nВажно\nРабота,Цена\nКладка,1000');
  });

  it('отдаёт doc как HTML Word и xls как SpreadsheetML', async () => {
    const doc = await buildOfficeFile({ name: 'акт.docx', blocks }, 'doc');
    const xls = await buildOfficeFile({ name: 'смета.xlsx', blocks }, 'xls');
    const docHtml = await doc.text();
    const xlsXml = await xls.text();

    expect(doc.type).toBe('application/msword');
    expect(docHtml).toContain('<h1>');
    expect(docHtml).toContain('Акт');
    expect(docHtml).toContain('<strong>Важно</strong>');
    expect(docHtml).not.toContain('**');
    expect(xls.type).toBe('application/vnd.ms-excel');
    expect(xlsXml).toContain('ss:Type="Number">1000');
    expect(xlsXml).toContain('Кладка');
  });
});

describe('buildImagePdf', () => {
  it('кладёт картинку в PDF так, что xref указывает на объекты', () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]);
    const pdf = buildImagePdf([{ width: 2, height: 2, jpeg }]);
    const text = latin1(pdf);
    const start = Number(/startxref\n(\d+)/.exec(text)?.[1]);
    const xref = text.slice(start).split('\n');

    expect(text.startsWith('%PDF-1.4\n')).toBe(true);
    expect(text.slice(start, start + 4)).toBe('xref');
    const obj1 = Number(xref[3].slice(0, 10));
    expect(text.startsWith('1 0 obj', obj1)).toBe(true);
    expect(text).toContain('/Filter /DCTDecode');
    expect(text).toContain(latin1(jpeg));
  });
});
