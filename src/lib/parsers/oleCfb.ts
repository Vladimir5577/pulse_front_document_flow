/** OLE Compound File: общий контейнер для .xls и .doc. */

const OLE_MAGIC = [0xd0, 0xcf, 0x11, 0xe0];
const ENDOFCHAIN = 0xfffffffe;

export function isOleCompound(bytes: Uint8Array): boolean {
  return OLE_MAGIC.every((byte, index) => bytes[index] === byte);
}

function u16(view: DataView, offset: number): number {
  return view.getUint16(offset, true);
}

function u32(view: DataView, offset: number): number {
  return view.getUint32(offset, true);
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function readChain(
  bytes: Uint8Array,
  fat: number[],
  start: number,
  sectorSize: number,
): Uint8Array {
  const parts: Uint8Array[] = [];
  const seen = new Set<number>();
  let sector = start;
  while (sector < 0xfffffffc && !seen.has(sector)) {
    seen.add(sector);
    const offset = (sector + 1) * sectorSize;
    parts.push(bytes.subarray(offset, offset + sectorSize));
    sector = fat[sector] ?? ENDOFCHAIN;
  }
  return concatBytes(parts);
}

export function readCfbStream(bytes: Uint8Array, name: string): Uint8Array | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const sectorShift = u16(view, 0x1e);
  const sectorSize = 1 << sectorShift;
  const miniShift = u16(view, 0x20);
  const miniSize = 1 << miniShift;
  const dirFirst = u32(view, 0x30);
  const miniCutoff = u32(view, 0x38);
  const miniFatFirst = u32(view, 0x3c);
  const difatFirst = u32(view, 0x44);
  const difatCount = u32(view, 0x48);

  const difat: number[] = [];
  for (let i = 0; i < 109; i += 1) {
    const entry = view.getInt32(0x4c + i * 4, true);
    if (entry >= 0) difat.push(entry >>> 0);
  }
  let difatSector = difatFirst;
  for (let n = 0; n < difatCount && difatSector < 0xfffffffc; n += 1) {
    const offset = (difatSector + 1) * sectorSize;
    const last = sectorSize / 4 - 1;
    for (let i = 0; i < last; i += 1) {
      const next = view.getInt32(offset + i * 4, true);
      if (next >= 0) difat.push(next >>> 0);
    }
    difatSector = u32(view, offset + last * 4);
  }

  const fat: number[] = [];
  for (const fatSector of difat) {
    const offset = (fatSector + 1) * sectorSize;
    for (let i = 0; i < sectorSize / 4; i += 1) {
      fat.push(u32(view, offset + i * 4));
    }
  }

  const directory = readChain(bytes, fat, dirFirst, sectorSize);
  const dirView = new DataView(directory.buffer, directory.byteOffset, directory.byteLength);

  type Entry = { name: string; type: number; start: number; size: number };
  const entries: Entry[] = [];
  for (let offset = 0; offset + 128 <= directory.length; offset += 128) {
    const nameBytes = u16(dirView, offset + 64);
    const chars = Math.max(0, nameBytes / 2 - 1);
    let entryName = '';
    for (let i = 0; i < chars; i += 1) {
      entryName += String.fromCharCode(u16(dirView, offset + i * 2));
    }
    entries.push({
      name: entryName,
      type: directory[offset + 66] ?? 0,
      start: u32(dirView, offset + 0x74),
      size: u32(dirView, offset + 0x78),
    });
  }

  const target = entries.find((entry) => entry.type === 2 && entry.name === name);
  if (!target) return null;

  if (target.size >= miniCutoff) {
    return readChain(bytes, fat, target.start, sectorSize).subarray(0, target.size);
  }

  const root = entries.find((entry) => entry.type === 5);
  if (!root) return null;
  const miniStream = readChain(bytes, fat, root.start, sectorSize);
  const miniFatBytes = readChain(bytes, fat, miniFatFirst, sectorSize);
  const miniFat: number[] = [];
  const miniFatView = new DataView(
    miniFatBytes.buffer,
    miniFatBytes.byteOffset,
    miniFatBytes.byteLength,
  );
  for (let i = 0; i + 4 <= miniFatBytes.length; i += 4) {
    miniFat.push(u32(miniFatView, i));
  }

  const parts: Uint8Array[] = [];
  const seen = new Set<number>();
  let sector = target.start;
  while (sector < 0xfffffffc && !seen.has(sector)) {
    seen.add(sector);
    const offset = sector * miniSize;
    parts.push(miniStream.subarray(offset, offset + miniSize));
    sector = miniFat[sector] ?? ENDOFCHAIN;
  }
  return concatBytes(parts).subarray(0, target.size);
}
