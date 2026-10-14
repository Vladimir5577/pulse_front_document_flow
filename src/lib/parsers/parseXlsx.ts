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

const DATE_FORMATS = new Map([
  [14, 'mm-dd-yy'], [15, 'd-mmm-yy'], [16, 'd-mmm'], [17, 'mmm-yy'],
  [18, 'h:mm AM/PM'], [19, 'h:mm:ss AM/PM'], [20, 'h:mm'], [21, 'h:mm:ss'],
  [22, 'm/d/yy h:mm'], [45, 'mm:ss'], [46, '[h]:mm:ss'], [47, 'mmss.0'],
]);

async function readDateStyles(zip: ZipArchive): Promise<Map<number, string>> {
  const styles = await readXml(zip, 'xl/styles.xml');
  const dateStyles = new Map<number, string>();
  if (!styles) return dateStyles;

  const dateFormats = new Map(DATE_FORMATS);
  for (const format of Array.from(styles.getElementsByTagName('numFmt'))) {
    const code = format.getAttribute('formatCode') ?? '';
    const meaningful = code.replace(/"[^"]*"|\\.|_.|\*./g, '')
      .replace(/\[([^\]]*)\]/g, (token, content: string) => /^[hms]+$/i.test(content) ? token : '')
      .split(';')[0];
    if (/[ymdhs]/i.test(meaningful)) {
      dateFormats.set(Number(format.getAttribute('numFmtId')), meaningful);
    }
  }

  const cellFormats = styles.getElementsByTagName('cellXfs')[0];
  Array.from(cellFormats?.getElementsByTagName('xf') ?? []).forEach((format, index) => {
    const id = Number(format.getAttribute('numFmtId') ?? 0);
    const code = dateFormats.get(id);
    if (code) dateStyles.set(index, code);
  });

  return dateStyles;
}

function excelDate(serial: number, format: string): string {
  if (!Number.isFinite(serial)) return String(serial);
  const tokens = format.replace(/AM\/PM|A\/P/ig, '').match(/\[[hms]+\]|y+|m+|d+|h+|s+/ig) ?? [];
  const isMinute = (token: string, index: number) => /^m{1,2}$/i.test(token)
    && (/h/i.test(tokens[index - 1] ?? '') || /^s/i.test(tokens[index + 1] ?? ''));
  const hasTime = /[hs]|\[m+\]|AM\/PM|A\/P/i.test(format);
  const hasDate = tokens.some((token, index) => /^[yd]/i.test(token)
    || (/^m/i.test(token) && !isMinute(token, index)));
  const precision = Math.min(format.match(/s[^a-z]*\.(0+)/i)?.[1].length ?? 0, 3);
  const factor = 10 ** precision;
  const roundedSerial = hasTime ? Math.round(serial * 86400 * factor) / factor / 86400 : serial;
  let time = '';
  if (hasTime) {
    const elapsed = format.match(/\[([hms])\1*\]/i)?.[1]?.toLowerCase();
    const seconds = Math.round(Math.abs(serial) * 86400 * factor) / factor;
    const wholeSeconds = Math.floor(seconds);
    const hours = Math.floor(wholeSeconds / 3600) % 24;
    const minutes = Math.floor(wholeSeconds / 60) % 60;
    const pad = (value: number) => String(value).padStart(2, '0');
    const parts: string[] = [];
    if (elapsed === 's') {
      parts.push(String(wholeSeconds));
    } else if (elapsed === 'm') {
      parts.push(String(Math.floor(wholeSeconds / 60)));
    } else {
      if (/h/i.test(format)) {
        parts.push(elapsed === 'h' ? String(Math.floor(wholeSeconds / 3600))
          : pad(/AM\/PM|A\/P/i.test(format) ? hours % 12 || 12 : hours));
      }
      if (tokens.some(isMinute)) parts.push(pad(minutes));
    }
    if (/s/i.test(format) && elapsed !== 's') parts.push(pad(wholeSeconds % 60));
    time = parts.join(':');
    if (precision) time += `.${String(Math.round(seconds * factor) % factor).padStart(precision, '0')}`;
    if (/AM\/PM|A\/P/i.test(format)) time += hours < 12 ? ' AM' : ' PM';
    if (serial < 0 && !hasDate) time = `-${time}`;
  }
  if (!hasDate) return time;
  const date = new Date(Math.round((roundedSerial - 25569) * 86400 * 1000));
  if (Number.isNaN(date.getTime())) return String(serial);
  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${day}.${month}.${date.getUTCFullYear()}${time ? ` ${time}` : ''}`;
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
  dateStyles: Map<number, string>,
): string {
  const type = cell.getAttribute('t');
  const raw = cell.getElementsByTagName('v')[0]?.textContent ?? '';

  if (type === 's') return strings[Number(raw)] ?? '';
  if (type === 'inlineStr') return collectText(cell);
  if (type === 'b') return raw === '1' ? 'да' : 'нет';
  if (type === 'str' || type === 'e') return raw;
  const format = dateStyles.get(Number(cell.getAttribute('s') ?? -1));
  if (raw && (type === null || type === 'n') && format) return excelDate(Number(raw), format);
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
