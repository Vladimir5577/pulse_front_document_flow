/**
 * Разбор .xlsx (zip + XML) в таблицу. Формулы не считаем — берём кэш из файла.
 * jszip уже стоит как зависимость docx-preview. Старый .xls — в parseXls.
 */

import { isOleCompound } from './oleCfb';
import { parseXlsSheets } from './parseXls';
type ZipArchive = Awaited<ReturnType<typeof openZip>>;

export type XlsxSheetPreview = {
  name: string;
  rows: string[][];
  totalRows: number;
};

function blobName(data: Blob, filename?: string): string {
  if (filename) return filename;
  return data instanceof File ? data.name : 'файл';
}

async function openZip(data: Blob, filename?: string) {
  const { default: JSZip } = await import('jszip');
  try {
    return await JSZip.loadAsync(data);
  } catch {
    throw new Error(
      `Не удалось открыть «${blobName(data, filename)}»: файл повреждён или это старый формат Office`,
    );
  }
}

async function readXml(zip: ZipArchive, path: string): Promise<Document | null> {
  const entry = zip.file(path);
  if (!entry) return null;
  return new DOMParser().parseFromString(await entry.async('string'), 'application/xml');
}

function collectText(node: Element): string {
  let text = '';
  for (const child of Array.from(node.getElementsByTagName('*'))) {
    const tag = child.localName;
    if (tag === 't') text += child.textContent ?? '';
    else if (tag === 'tab') text += '\t';
    else if (tag === 'br' || tag === 'cr') text += '\n';
  }
  return text;
}

/** `BC12` -> 54: номер колонки, чтобы разложить ячейки по местам с учётом дырок. */
function columnIndex(ref: string): number {
  const letters = ref.replace(/\d+/g, '');
  return Array.from(letters).reduce((index, letter) => index * 26 + (letter.charCodeAt(0) - 64), 0) - 1;
}

const DATE_FORMAT_IDS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47]);

async function readDateStyles(zip: ZipArchive): Promise<Set<number>> {
  const styles = await readXml(zip, 'xl/styles.xml');
  const dateStyles = new Set<number>();
  if (!styles) return dateStyles;

  const customDateFormats = new Set<number>();
  for (const format of Array.from(styles.getElementsByTagName('numFmt'))) {
    const code = format.getAttribute('formatCode') ?? '';
    const meaningful = code.replace(/\[[^\]]*\]|"[^"]*"|\\./g, '');
    if (/[ymdhs]/i.test(meaningful)) {
      customDateFormats.add(Number(format.getAttribute('numFmtId')));
    }
  }

  const cellFormats = styles.getElementsByTagName('cellXfs')[0];
  Array.from(cellFormats?.getElementsByTagName('xf') ?? []).forEach((format, index) => {
    const id = Number(format.getAttribute('numFmtId') ?? 0);
    if (DATE_FORMAT_IDS.has(id) || customDateFormats.has(id)) dateStyles.add(index);
  });

  return dateStyles;
}

function excelDate(serial: number): string {
  const date = new Date(Math.round((serial - 25569) * 86400 * 1000));
  if (Number.isNaN(date.getTime())) return String(serial);
  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${day}.${month}.${date.getUTCFullYear()}`;
}

async function readSharedStrings(zip: ZipArchive): Promise<string[]> {
  const shared = await readXml(zip, 'xl/sharedStrings.xml');
  return Array.from(shared?.getElementsByTagName('si') ?? []).map((item) =>
    Array.from(item.getElementsByTagName('t'))
      .map((node) => node.textContent ?? '')
      .join(''),
  );
}

async function readSheetList(zip: ZipArchive): Promise<{ name: string; path: string }[]> {
  const workbook = await readXml(zip, 'xl/workbook.xml');
  const rels = await readXml(zip, 'xl/_rels/workbook.xml.rels');

  const targetById = new Map<string, string>();
  for (const rel of Array.from(rels?.getElementsByTagName('Relationship') ?? [])) {
    targetById.set(rel.getAttribute('Id') ?? '', rel.getAttribute('Target') ?? '');
  }

  const sheets = Array.from(workbook?.getElementsByTagName('sheet') ?? []).map((sheet, index) => {
    const target = targetById.get(sheet.getAttribute('r:id') ?? '') ?? `worksheets/sheet${index + 1}.xml`;
    return {
      name: sheet.getAttribute('name') ?? `Лист ${index + 1}`,
      path: target.startsWith('/') ? target.slice(1) : `xl/${target}`,
    };
  });

  if (sheets.length) return sheets;
  return Object.keys(zip.files)
    .filter((path) => path.startsWith('xl/worksheets/') && path.endsWith('.xml'))
    .sort()
    .map((path, index) => ({ name: `Лист ${index + 1}`, path }));
}

function cellValue(
  cell: Element,
  strings: string[],
  dateStyles: Set<number>,
): string {
  const type = cell.getAttribute('t');
  const raw = cell.getElementsByTagName('v')[0]?.textContent ?? '';

  if (type === 's') return strings[Number(raw)] ?? '';
  if (type === 'inlineStr') return collectText(cell);
  if (type === 'b') return raw === '1' ? 'да' : 'нет';
  if (raw && dateStyles.has(Number(cell.getAttribute('s') ?? -1))) return excelDate(Number(raw));
  return raw;
}

export async function parseXlsxSheets(
  data: Blob,
  options: { maxRows: number; filename?: string },
): Promise<XlsxSheetPreview[]> {
  const header = new Uint8Array(await data.slice(0, 8).arrayBuffer());
  if (isOleCompound(header)) {
    return parseXlsSheets(data, options);
  }

  const zip = await openZip(data, options.filename);
  const [strings, dateStyles, sheets] = await Promise.all([
    readSharedStrings(zip),
    readDateStyles(zip),
    readSheetList(zip),
  ]);

  const result: XlsxSheetPreview[] = [];

  for (const sheet of sheets) {
    const document = await readXml(zip, sheet.path);
    if (!document) continue;

    const xmlRows = Array.from(document.getElementsByTagName('row'));
    const rows: string[][] = [];

    for (const row of xmlRows.slice(0, options.maxRows)) {
      const cells: string[] = [];

      for (const cell of Array.from(row.getElementsByTagName('c'))) {
        const value = cellValue(cell, strings, dateStyles).replace(/\s+/g, ' ').trim();
        const at = columnIndex(cell.getAttribute('r') ?? '');
        if (at >= 0) cells[at] = value;
      }

      while (cells.length && !cells[cells.length - 1]) cells.pop();
      if (cells.some(Boolean)) rows.push(Array.from(cells, (cell) => cell ?? ''));
    }

    if (!rows.length) continue;
    result.push({ name: sheet.name, rows, totalRows: xmlRows.length });
  }

  if (!result.length) {
    throw new Error(`В «${blobName(data, options.filename)}» не нашлось заполненных ячеек`);
  }

  return result;
}
