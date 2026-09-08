/**
 * Текст из .doc (OLE + Word FIB / piece table). Вёрстку, картинки и поля
 * не восстанавливаем — только абзацы для превью.
 *
 * ponytail: без таблиц/стилей; LibreOffice→docx на бэке, если нужна вёрстка.
 */

import { isOleCompound, readCfbStream } from './oleCfb';

const CP1251 = (() => {
  const map = new Uint16Array(128);
  const extra = [
    0x0402, 0x0403, 0x201a, 0x0453, 0x201e, 0x2026, 0x2020, 0x2021, 0x20ac, 0x2030, 0x0409,
    0x2039, 0x040a, 0x040c, 0x040b, 0x040f, 0x0452, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022,
    0x2013, 0x2014, 0x0098, 0x2122, 0x0459, 0x203a, 0x045a, 0x045c, 0x045b, 0x045f, 0x00a0,
    0x040e, 0x045e, 0x0408, 0x00a4, 0x0490, 0x00a6, 0x00a7, 0x0401, 0x00a9, 0x0404, 0x00ab,
    0x00ac, 0x00ad, 0x00ae, 0x0407, 0x00b0, 0x00b1, 0x0406, 0x0456, 0x0491, 0x00b5, 0x00b6,
    0x00b7, 0x0451, 0x2116, 0x0454, 0x00bb, 0x0458, 0x0405, 0x0455, 0x0457,
  ];
  extra.forEach((code, index) => {
    map[index] = code;
  });
  for (let i = 0; i < 64; i += 1) map[0x40 + i] = 0x0410 + i;
  return map;
})();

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

function decode1251(bytes: Uint8Array): string {
  let text = '';
  for (const byte of bytes) {
    text += byte < 0x80 ? String.fromCharCode(byte) : String.fromCharCode(CP1251[byte - 0x80] ?? byte);
  }
  return text;
}

function decodeUtf16(bytes: Uint8Array): string {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let text = '';
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    text += String.fromCharCode(u16(view, i));
  }
  return text;
}

/** Служебные знаки Word → перевод строки / таб, картинки выкидываем. */
function cleanupWordText(text: string): string {
  let out = '';
  let inFieldCode = false;
  for (const char of text) {
    const code = char.charCodeAt(0);
    if (code === 0x13) {
      inFieldCode = true;
      continue;
    }
    if (code === 0x14) {
      inFieldCode = false;
      continue;
    }
    if (code === 0x15) {
      inFieldCode = false;
      continue;
    }
    if (inFieldCode) continue;
    if (code === 7) {
      out += '\t';
      continue;
    }
    if (code === 0x0b || code === 0x0c || code === 0x0e) {
      out += '\n';
      continue;
    }
    if (code < 32 && code !== 9 && code !== 10 && code !== 13) continue;
    out += char;
  }
  return out.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function readPieceTable(clx: Uint8Array): { fc: number; ansi: boolean; chars: number }[] {
  const view = new DataView(clx.buffer, clx.byteOffset, clx.byteLength);
  let offset = 0;
  while (offset < clx.length) {
    const tag = clx[offset] ?? 0;
    if (tag === 1) {
      if (offset + 3 > clx.length) break;
      offset += 3 + u16(view, offset + 1);
      continue;
    }
    if (tag !== 2 || offset + 5 > clx.length) break;
    const size = u32(view, offset + 1);
    const table = clx.subarray(offset + 5, offset + 5 + size);
    const tableView = new DataView(table.buffer, table.byteOffset, table.byteLength);
    const count = (size - 4) / 12;
    if (count < 1 || !Number.isInteger(count)) break;
    const pieces: { fc: number; ansi: boolean; chars: number }[] = [];
    const pcdAt = (count + 1) * 4;
    for (let i = 0; i < count; i += 1) {
      const start = u32(tableView, i * 4);
      const end = u32(tableView, (i + 1) * 4);
      const rawFc = u32(tableView, pcdAt + i * 8 + 2);
      const ansi = (rawFc & 0x40000000) !== 0;
      const fc = ansi ? (rawFc & ~0x40000000) / 2 : rawFc;
      pieces.push({ fc, ansi, chars: Math.max(0, end - start) });
    }
    return pieces;
  }
  return [];
}

function extractDocText(bytes: Uint8Array): string {
  const word = readCfbStream(bytes, 'WordDocument');
  if (!word || word.length < 0x20) {
    throw new Error('нет потока WordDocument');
  }
  const view = new DataView(word.buffer, word.byteOffset, word.byteLength);
  if (u16(view, 0) !== 0xa5ec) {
    throw new Error('это не файл Word');
  }
  const flags = u16(view, 0x0a);
  if (flags & 0x0100) {
    throw new Error('документ защищён паролем');
  }

  const tableName = flags & 0x0200 ? '1Table' : '0Table';
  const table = readCfbStream(bytes, tableName);
  const csw = u16(view, 0x20);
  let cursor = 0x22 + csw * 2;
  const cslw = u16(view, cursor);
  cursor += 2;
  const ccpText = cursor + 12 <= word.length ? u32(view, cursor + 12) : 0;
  cursor += cslw * 4;
  const cbRgFcLcb = u16(view, cursor);
  cursor += 2;
  const clxIndex = 32;
  const clxAt = cursor + clxIndex * 8;
  const fcClx = clxAt + 8 <= word.length ? u32(view, clxAt) : 0;
  const lcbClx = clxAt + 8 <= word.length ? u32(view, clxAt + 4) : 0;

  let pieces = table && lcbClx > 0 ? readPieceTable(table.subarray(fcClx, fcClx + lcbClx)) : [];
  if (!pieces.length) {
    const fcMin = u32(view, 0x18);
    const fcMac = u32(view, 0x1c);
    if (fcMac > fcMin && fcMac <= word.length) {
      pieces = [{ fc: fcMin, ansi: true, chars: fcMac - fcMin }];
    }
  }

  let taken = 0;
  let text = '';
  for (const piece of pieces) {
    if (ccpText && taken >= ccpText) break;
    const chars = ccpText ? Math.min(piece.chars, ccpText - taken) : piece.chars;
    const byteLen = piece.ansi ? chars : chars * 2;
    const slice = word.subarray(piece.fc, piece.fc + byteLen);
    text += piece.ansi ? decode1251(slice) : decodeUtf16(slice);
    taken += chars;
  }

  return cleanupWordText(text);
}

export async function parseDocText(
  data: Blob,
  filename?: string,
): Promise<string> {
  const bytes = new Uint8Array(await data.arrayBuffer());
  if (!isOleCompound(bytes)) {
    throw new Error(`«${blobName(data, filename)}» — не старый формат Word`);
  }
  try {
    const text = extractDocText(bytes);
    if (!text) throw new Error('пусто');
    return text;
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'не удалось прочитать';
    throw new Error(`Не удалось открыть «${blobName(data, filename)}»: ${reason}`);
  }
}

export async function parseDocHtml(data: Blob, filename?: string): Promise<string> {
  const text = await parseDocText(data, filename);
  const body = text
    .split(/\n/)
    .map((line) => `<p>${escapeHtml(line) || '<br>'}</p>`)
    .join('');
  return (
    '<div style="max-width:794px;margin:24px auto;background:#fff;padding:48px 64px;' +
    `min-height:100%;box-shadow:0 0 0 1px #e5e5e5">${body}</div>`
  );
}
