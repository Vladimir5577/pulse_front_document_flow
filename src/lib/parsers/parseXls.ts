/**
 * Разбор .xls (OLE Compound File + BIFF8) в ту же таблицу, что parseXlsx.
 * Формулы не считаем — берём кэш из файла.
 *
 * ponytail: BIFF5/HTML-xls не трогаем; SheetJS, если понадобятся экзотика и сводные.
 */

import { readCfbStream } from './oleCfb';
import type { XlsxSheetPreview } from './parseXlsx';

const DATE_FORMAT_IDS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47]);

function blobName(data: Blob, filename?: string): string {
  if (filename) return filename;
  return data instanceof File ? data.name : 'файл';
}

function u16(view: DataView, offset: number): number {
  return view.getUint16(offset, true);
}

function u32(view: DataView, offset: number): number {
  return view.getUint32(offset, true);
}

function excelDate(serial: number): string {
  const date = new Date(Math.round((serial - 25569) * 86400 * 1000));
  if (Number.isNaN(date.getTime())) return String(serial);
  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${day}.${month}.${date.getUTCFullYear()}`;
}

function decodeRk(rk: number): number {
  let value: number;
  if (rk & 2) {
    value = rk >> 2;
  } else {
    const bits = new ArrayBuffer(8);
    const words = new Uint32Array(bits);
    words[1] = rk & 0xfffffffc;
    value = new Float64Array(bits)[0];
  }
  return rk & 1 ? value / 100 : value;
}

type BiffRecord = { op: number; data: Uint8Array };

function readRecords(bytes: Uint8Array): BiffRecord[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const records: BiffRecord[] = [];
  let offset = 0;
  while (offset + 4 <= bytes.length) {
    const op = u16(view, offset);
    const length = u16(view, offset + 2);
    offset += 4;
    if (offset + length > bytes.length) break;
    records.push({ op, data: bytes.subarray(offset, offset + length) });
    offset += length;
  }
  return records;
}

class SstReader {
  private chunk = 0;
  private pos = 0;

  constructor(private readonly chunks: Uint8Array[]) {}

  remaining(): number {
    return (this.chunks[this.chunk]?.length ?? 0) - this.pos;
  }

  private ensure(n: number): boolean {
    while (this.remaining() < n) {
      if (this.chunk + 1 >= this.chunks.length) return false;
      this.chunk += 1;
      this.pos = 0;
    }
    return this.remaining() >= n;
  }

  u8(): number {
    if (!this.ensure(1)) return 0;
    const value = this.chunks[this.chunk][this.pos] ?? 0;
    this.pos += 1;
    return value;
  }

  u16(): number {
    return this.u8() | (this.u8() << 8);
  }

  u32(): number {
    return this.u16() | (this.u16() << 16);
  }

  private chars(count: number, wide: boolean): string {
    let text = '';
    for (let i = 0; i < count; i += 1) {
      if (this.remaining() < (wide ? 2 : 1)) break;
      text += String.fromCharCode(wide ? this.u16() : this.u8());
    }
    return text;
  }

  skip(n: number): void {
    let left = n;
    while (left > 0 && this.ensure(1)) {
      const take = Math.min(left, this.remaining());
      this.pos += take;
      left -= take;
    }
  }

  /** Строка SST: CONTINUE посреди текста начинается с нового flags-байта. */
  readString(): string {
    const count = this.u16();
    let flags = this.u8();
    const rich = flags & 0x08 ? this.u16() : 0;
    const phonetic = flags & 0x04 ? this.u32() : 0;
    let left = count;
    let text = '';
    while (left > 0) {
      const wide = (flags & 0x01) !== 0;
      const avail = Math.floor(this.remaining() / (wide ? 2 : 1));
      const take = Math.min(left, Math.max(0, avail));
      text += this.chars(take, wide);
      left -= take;
      if (left <= 0) break;
      if (this.chunk + 1 >= this.chunks.length) break;
      this.chunk += 1;
      this.pos = 0;
      flags = this.u8();
    }
    this.skip(rich * 4 + phonetic);
    return text;
  }
}

function parseSst(records: BiffRecord[], index: number): { strings: string[]; next: number } {
  const chunks = [records[index].data];
  let next = index + 1;
  while (next < records.length && records[next].op === 0x003c) {
    chunks.push(records[next].data);
    next += 1;
  }
  const reader = new SstReader(chunks);
  reader.u32();
  const unique = reader.u32();
  const strings: string[] = [];
  for (let i = 0; i < unique && reader.remaining() > 0; i += 1) {
    strings.push(reader.readString());
  }
  return { strings, next };
}

function readBiffString(data: Uint8Array, offset: number, byteLength: boolean): string {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const count = byteLength ? data[offset] ?? 0 : u16(view, offset);
  const flags = data[offset + (byteLength ? 1 : 2)] ?? 0;
  const wide = (flags & 0x01) !== 0;
  let pos = offset + (byteLength ? 2 : 3);
  let text = '';
  for (let i = 0; i < count && pos < data.length; i += 1) {
    if (wide) {
      text += String.fromCharCode(u16(view, pos));
      pos += 2;
    } else {
      text += String.fromCharCode(data[pos] ?? 0);
      pos += 1;
    }
  }
  return text;
}

function formatNumber(value: number, xf: number, dateStyles: Set<number>): string {
  if (dateStyles.has(xf)) return excelDate(value);
  return String(value);
}

export async function parseXlsSheets(
  data: Blob,
  options: { maxRows: number; filename?: string },
): Promise<XlsxSheetPreview[]> {
  const bytes = new Uint8Array(await data.arrayBuffer());
  const workbook =
    readCfbStream(bytes, 'Workbook') ?? readCfbStream(bytes, 'Book');
  if (!workbook) {
    throw new Error(
      `Не удалось открыть «${blobName(data, options.filename)}»: нет потока Workbook`,
    );
  }

  const records = readRecords(workbook);
  const strings: string[] = [];
  const sheets: { name: string; pos: number }[] = [];
  const dateStyles = new Set<number>();
  const customDateFormats = new Set<number>();
  let xfIndex = 0;

  for (let i = 0; i < records.length; i += 1) {
    const { op, data: rec } = records[i];
    const view = new DataView(rec.buffer, rec.byteOffset, rec.byteLength);

    if (op === 0x00fc) {
      const parsed = parseSst(records, i);
      strings.push(...parsed.strings);
      i = parsed.next - 1;
      continue;
    }
    if (op === 0x0085 && rec.length >= 8) {
      sheets.push({
        pos: u32(view, 0),
        name: readBiffString(rec, 6, true) || `Лист ${sheets.length + 1}`,
      });
      continue;
    }
    if ((op === 0x001e || op === 0x041e) && rec.length >= 3) {
      const id = u16(view, 0);
      const code = readBiffString(rec, 2, true);
      const meaningful = code.replace(/\[[^\]]*\]|"[^"]*"|\\./g, '');
      if (/[ymdhs]/i.test(meaningful)) customDateFormats.add(id);
      continue;
    }
    if (op === 0x00e0 && rec.length >= 4) {
      const id = u16(view, 2);
      if (DATE_FORMAT_IDS.has(id) || customDateFormats.has(id)) dateStyles.add(xfIndex);
      xfIndex += 1;
    }
  }

  const result: XlsxSheetPreview[] = [];

  for (const sheet of sheets) {
    const rows = new Map<number, string[]>();
    let maxRow = -1;

    const put = (row: number, col: number, value: string) => {
      if (row >= options.maxRows) return;
      const text = value.replace(/\s+/g, ' ').trim();
      if (!text) return;
      const line = rows.get(row) ?? [];
      line[col] = text;
      rows.set(row, line);
      if (row > maxRow) maxRow = row;
    };

    let offset = 0;
    let inSheet = false;
    const bookView = new DataView(workbook.buffer, workbook.byteOffset, workbook.byteLength);
    while (offset + 4 <= workbook.length) {
      const recPos = offset;
      const op = u16(bookView, offset);
      const length = u16(bookView, offset + 2);
      const start = offset + 4;
      if (start + length > workbook.length) break;
      const rec = workbook.subarray(start, start + length);
      const recView = new DataView(rec.buffer, rec.byteOffset, rec.byteLength);
      offset = start + length;

      if (recPos === sheet.pos) inSheet = true;
      if (!inSheet) continue;
      if (op === 0x000a) break;

      if (op === 0x00fd && rec.length >= 10) {
        put(u16(recView, 0), u16(recView, 2), strings[u32(recView, 6)] ?? '');
      } else if (op === 0x0204 && rec.length >= 8) {
        put(u16(recView, 0), u16(recView, 2), readBiffString(rec, 6, false));
      } else if (op === 0x0203 && rec.length >= 14) {
        put(
          u16(recView, 0),
          u16(recView, 2),
          formatNumber(recView.getFloat64(6, true), u16(recView, 4), dateStyles),
        );
      } else if (op === 0x027e && rec.length >= 10) {
        put(
          u16(recView, 0),
          u16(recView, 2),
          formatNumber(decodeRk(u32(recView, 6)), u16(recView, 4), dateStyles),
        );
      } else if (op === 0x00bd && rec.length >= 6) {
        const row = u16(recView, 0);
        let col = u16(recView, 2);
        for (let pos = 4; pos + 6 <= rec.length - 2; pos += 6, col += 1) {
          put(row, col, formatNumber(decodeRk(u32(recView, pos + 2)), u16(recView, pos), dateStyles));
        }
      } else if ((op === 0x0006 || op === 0x0406) && rec.length >= 14) {
        const cached = rec.subarray(6, 14);
        if (cached[6] !== 0xff || cached[7] !== 0xff) {
          put(
            u16(recView, 0),
            u16(recView, 2),
            formatNumber(recView.getFloat64(6, true), u16(recView, 4), dateStyles),
          );
        } else if (cached[0] === 1) {
          put(u16(recView, 0), u16(recView, 2), cached[2] === 1 ? 'да' : 'нет');
        }
      } else if (op === 0x0205 && rec.length >= 8) {
        const isError = rec[7] === 1;
        if (!isError) put(u16(recView, 0), u16(recView, 2), rec[6] === 1 ? 'да' : 'нет');
      }
    }

    const ordered = [...rows.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([, cells]) => {
        while (cells.length && !cells[cells.length - 1]) cells.pop();
        return Array.from(cells, (cell) => cell ?? '');
      })
      .filter((cells) => cells.some(Boolean));

    if (!ordered.length) continue;
    result.push({
      name: sheet.name,
      rows: ordered,
      totalRows: maxRow + 1,
    });
  }

  if (!result.length) {
    throw new Error(`В «${blobName(data, options.filename)}» не нашлось заполненных ячеек`);
  }

  return result;
}
