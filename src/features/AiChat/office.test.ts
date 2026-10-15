import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';

import { readAttachment } from './attachments';
import { readDocx, readXlsx } from './office';

async function zipToFile(zip: JSZip, name: string): Promise<File> {
  return new File([await zip.generateAsync({ type: 'arraybuffer' })], name);
}

function paragraph(text: string): string {
  return `<w:p><w:r><w:t>${text}</w:t></w:r></w:p>`;
}

async function docxFile(body: string, name = 'акт.docx'): Promise<File> {
  const zip = new JSZip();
  zip.file(
    'word/document.xml',
    `<?xml version="1.0"?>
     <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
       <w:body>${body}</w:body>
     </w:document>`,
  );
  return zipToFile(zip, name);
}

type Cell = { ref: string; value: string; type?: string; style?: number };

async function xlsxFile(
  rows: Cell[][],
  options: { strings?: string[]; sheetName?: string; dateStyle?: boolean } = {},
): Promise<File> {
  const zip = new JSZip();

  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0"?>
     <workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
       <sheets><sheet name="${options.sheetName ?? 'Смета'}" sheetId="1" r:id="rId1"/></sheets>
     </workbook>`,
  );
  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0"?>
     <Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>`,
  );

  if (options.strings?.length) {
    zip.file(
      'xl/sharedStrings.xml',
      `<?xml version="1.0"?><sst>${options.strings.map((text) => `<si><t>${text}</t></si>`).join('')}</sst>`,
    );
  }

  if (options.dateStyle) {
    // Стиль 0 обычный, стиль 1 — встроенный формат даты (numFmtId 14).
    zip.file(
      'xl/styles.xml',
      `<?xml version="1.0"?><styleSheet><cellXfs count="2">
         <xf numFmtId="0"/><xf numFmtId="14"/>
       </cellXfs></styleSheet>`,
    );
  }

  const sheet = rows
    .map(
      (cells, index) =>
        `<row r="${index + 1}">${cells
          .map(
            (cell) =>
              `<c r="${cell.ref}"${cell.type ? ` t="${cell.type}"` : ''}${
                cell.style === undefined ? '' : ` s="${cell.style}"`
              }><v>${cell.value}</v></c>`,
          )
          .join('')}</row>`,
    )
    .join('');

  zip.file('xl/worksheets/sheet1.xml', `<?xml version="1.0"?><worksheet><sheetData>${sheet}</sheetData></worksheet>`);

  return zipToFile(zip, 'смета.xlsx');
}

describe('readDocx', () => {
  it('собирает абзацы по порядку', async () => {
    const text = await readDocx(await docxFile(paragraph('Акт №12') + paragraph('Подрядчик выполнил работы')));

    expect(text).toBe('Акт №12\nПодрядчик выполнил работы');
  });

  it('отдаёт таблицы строками, чтобы колонки не слиплись', async () => {
    const row = (a: string, b: string) =>
      `<w:tr><w:tc>${paragraph(a)}</w:tc><w:tc>${paragraph(b)}</w:tc></w:tr>`;
    const text = await readDocx(
      await docxFile(paragraph('Смета') + `<w:tbl>${row('Работа', 'Цена')}${row('Кладка', '1000')}</w:tbl>`),
    );

    expect(text).toBe('Смета\n| Работа | Цена |\n| Кладка | 1000 |');
  });

  it('объясняет, что делать со старым бинарным .doc', async () => {
    const file = new File(['\xD0\xCF\x11\xE0 not a zip'], 'старый.doc');

    await expect(readDocx(file)).rejects.toThrow(/повреждён или это старый формат/);
  });

  it('docx не уходит в разборщик старого .doc', async () => {
    const part = await readAttachment(await docxFile(paragraph('Привет'), 'письмо.docx'));

    expect(part.type).toBe('text');
    if (part.type === 'text') expect(part.text).toContain('Привет');
  });

  it('не отправляет модели документ из одних картинок', async () => {
    await expect(readDocx(await docxFile(paragraph('   ')))).rejects.toThrow(/пустой/);
  });
});

describe('readXlsx', () => {
  it('превращает лист в CSV с именем листа', async () => {
    const text = await readXlsx(
      await xlsxFile(
        [
          [
            { ref: 'A1', value: '0', type: 's' },
            { ref: 'B1', value: '1', type: 's' },
          ],
          [
            { ref: 'A2', value: '2', type: 's' },
            { ref: 'B2', value: '1500.5' },
          ],
        ],
        { strings: ['Материал', 'Сумма', 'Цемент'] },
      ),
    );

    expect(text).toBe('Лист «Смета»:\nМатериал,Сумма\nЦемент,1500.5');
  });

  it('сохраняет пустые колонки на своих местах', async () => {
    const text = await readXlsx(
      await xlsxFile([
        [
          { ref: 'A1', value: '10' },
          { ref: 'C1', value: '30' },
        ],
      ]),
    );

    expect(text).toBe('Лист «Смета»:\n10,,30');
  });

  it('показывает даты датами, а не серийными номерами Excel', async () => {
    const text = await readXlsx(
      await xlsxFile(
        [
          [
            { ref: 'A1', value: '45000', style: 1 },
            { ref: 'B1', value: '45000', style: 0 },
          ],
        ],
        { dateStyle: true },
      ),
    );

    // Одно и то же число: под форматом даты это 15.03.2023, без него — просто 45000.
    expect(text).toBe('Лист «Смета»:\n15.03.2023,45000');
  });

  it('экранирует запятые в ячейках', async () => {
    const text = await readXlsx(
      await xlsxFile([[{ ref: 'A1', value: '0', type: 's' }]], { strings: ['Кирпич, красный'] }),
    );

    expect(text).toBe('Лист «Смета»:\n"Кирпич, красный"');
  });
});
