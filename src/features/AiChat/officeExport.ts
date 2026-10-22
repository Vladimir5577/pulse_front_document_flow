/**
 * Сборка скачиваемого файла из текста, который вернула модель.
 *
 * ponytail: .doc — HTML, который открывает Word, .xls — SpreadsheetML, не OLE.
 * Настоящий BIFF/.doc, если получатель отвергнет XML.
 * PDF — страницы-картинки: кириллица берётся из шрифта системы, текст в PDF
 * не выделяется. Вшитый TTF, если понадобится копирование из PDF.
 * Вёрстка исходного docx (колонтитулы, картинки) не сохраняется: модель видит
 * только текст, файл собирается заново.
 */
import { documentHtml, type DocBlock } from './officeReply';

export const SAVE_FORMATS = ['docx', 'doc', 'xlsx', 'xls', 'pdf'] as const;
export type SaveFormat = (typeof SAVE_FORMATS)[number];

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const SS_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const PKG_NS = 'http://schemas.openxmlformats.org/package/2006/relationships';
const CT_NS = 'http://schemas.openxmlformats.org/package/2006/content-types';
const OD_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

export function downloadName(name: string, format: SaveFormat): string {
  const base = name.replace(/\.(docx?|xlsx?|pdf)$/i, '').trim() || 'документ';
  return `${base}.${format}`;
}

function escapeXml(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function xmlT(value: string, tag: 'w:t' | 't'): string {
  const escaped = escapeXml(value);
  const space = /^\s|\s$/.test(value) ? ' xml:space="preserve"' : '';
  return `<${tag}${space}>${escaped}</${tag}>`;
}

function plain(text: string): string {
  return text.replace(/\*\*/g, '');
}

function numeric(value: string): string | null {
  const trimmed = value.trim();
  if (/^-?0\d/.test(trimmed)) return null;
  if (/^-?\d+$/.test(trimmed)) return trimmed;
  if (/^-?\d+\.\d+$/.test(trimmed)) return trimmed;
  if (/^-?\d+,\d+$/.test(trimmed)) return trimmed.replace(',', '.');
  return null;
}

function textRuns(text: string, size?: number, forceBold = false): string {
  const parts = text.split('**');
  const sizeXml = size ? `<w:sz w:val="${size}"/><w:szCs w:val="${size}"/>` : '';
  const runs = parts.map((part, index) => {
    if (!part) return '';
    const bold = forceBold || index % 2 === 1;
    const rPr = `${bold ? '<w:b/>' : ''}${sizeXml}`;
    return part
      .split('\n')
      .map((line, lineIndex) => {
        const br = lineIndex ? '<w:r><w:br/></w:r>' : '';
        return `${br}<w:r>${rPr ? `<w:rPr>${rPr}</w:rPr>` : ''}${xmlT(line, 'w:t')}</w:r>`;
      })
      .join('');
  });
  return runs.join('') || '<w:r><w:t></w:t></w:r>';
}

function paragraphXml(inner: string): string {
  return `<w:p>${inner || '<w:r><w:t></w:t></w:r>'}</w:p>`;
}

function tableXml(rows: string[][]): string {
  const cols = Math.max(1, ...rows.map((row) => row.length));
  const borders = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
    .map((edge) => `<w:${edge} w:val="single" w:sz="4" w:space="0" w:color="222222"/>`)
    .join('');
  const grid = Array.from({ length: cols }, () => `<w:gridCol w:w="${Math.floor(9000 / cols)}"/>`).join('');
  const body = rows
    .map((row, rowIndex) => {
      const cells = Array.from({ length: cols }, (_, col) => {
        const header = rowIndex === 0;
        const fill = header ? '<w:shd w:val="clear" w:color="auto" w:fill="F3F3F3"/>' : '';
        return `<w:tc><w:tcPr>${fill}</w:tcPr>${paragraphXml(textRuns(row[col] ?? '', undefined, header))}</w:tc>`;
      }).join('');
      return `<w:tr>${cells}</w:tr>`;
    })
    .join('');
  return `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${borders}</w:tblBorders></w:tblPr><w:tblGrid>${grid}</w:tblGrid>${body}</w:tbl>`;
}

function wordDocumentXml(blocks: DocBlock[]): string {
  const sizes = { 1: 36, 2: 32, 3: 28 } as const;
  const parts = blocks.map((block) => {
    if (block.kind === 'h') return paragraphXml(textRuns(block.text, sizes[block.level], true));
    if (block.kind === 'p') return paragraphXml(textRuns(block.text));
    return tableXml(block.rows);
  });
  parts.push(
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="851" w:bottom="1134" w:left="1418"/></w:sectPr>',
  );
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="${W_NS}"><w:body>${parts.join('')}</w:body></w:document>`;
}

function colLetter(index: number): string {
  let n = index;
  let out = '';
  while (n >= 0) {
    out = String.fromCharCode((n % 26) + 65) + out;
    n = Math.floor(n / 26) - 1;
  }
  return out;
}

export function sheetRows(blocks: DocBlock[]): string[][] {
  const rows: string[][] = [];
  for (const block of blocks) {
    if (block.kind === 'table') {
      for (const row of block.rows) rows.push(row.map(plain));
      continue;
    }
    const text = plain(block.text).trim();
    if (text) rows.push([text]);
  }
  return rows;
}

function sheetTitle(name: string): string {
  const base = name
    .replace(/\.[^.]+$/, '')
    .replace(/[\\/?*[\]:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return (base || 'Документ').slice(0, 31);
}

function sheetXml(rows: string[][]): string {
  const body = rows
    .map((row, rowIndex) => {
      const cells = row
        .map((value, col) => {
          const ref = `${colLetter(col)}${rowIndex + 1}`;
          const num = numeric(value);
          if (num !== null) return `<c r="${ref}"><v>${num}</v></c>`;
          if (!value) return '';
          return `<c r="${ref}" t="inlineStr"><is>${xmlT(value, 't')}</is></c>`;
        })
        .join('');
      return `<row r="${rowIndex + 1}">${cells}</row>`;
    })
    .join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="${SS_NS}"><sheetData>${body}</sheetData></worksheet>`;
}

async function zipOffice(files: Record<string, string>, mime: string): Promise<Blob> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  for (const [path, content] of Object.entries(files)) zip.file(path, content);
  return zip.generateAsync({ type: 'blob', mimeType: mime, compression: 'DEFLATE' });
}

function contentTypes(kind: 'docx' | 'xlsx'): string {
  const part =
    kind === 'docx'
      ? `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>`
      : `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="${CT_NS}">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  ${part}
</Types>`;
}

function packageRels(target: string): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${PKG_NS}">
  <Relationship Id="rId1" Type="${OD_REL}/officeDocument" Target="${target}"/>
</Relationships>`;
}

async function buildDocx(blocks: DocBlock[]): Promise<Blob> {
  return zipOffice(
    {
      '[Content_Types].xml': contentTypes('docx'),
      '_rels/.rels': packageRels('word/document.xml'),
      'word/_rels/document.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${PKG_NS}">
  <Relationship Id="rId1" Type="${OD_REL}/styles" Target="styles.xml"/>
</Relationships>`,
      'word/styles.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="${W_NS}">
  <w:docDefaults><w:rPrDefault><w:rPr>
    <w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>
    <w:sz w:val="24"/><w:szCs w:val="24"/>
  </w:rPr></w:rPrDefault></w:docDefaults>
</w:styles>`,
      'word/document.xml': wordDocumentXml(blocks),
    },
    DOCX_MIME,
  );
}

async function buildXlsx(blocks: DocBlock[], name: string): Promise<Blob> {
  return zipOffice(
    {
      '[Content_Types].xml': contentTypes('xlsx'),
      '_rels/.rels': packageRels('xl/workbook.xml'),
      'xl/workbook.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="${SS_NS}" xmlns:r="${OD_REL}">
  <sheets><sheet name="${escapeXml(sheetTitle(name))}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`,
      'xl/_rels/workbook.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${PKG_NS}">
  <Relationship Id="rId1" Type="${OD_REL}/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="${OD_REL}/styles" Target="styles.xml"/>
</Relationships>`,
      'xl/styles.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="${SS_NS}">
  <fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts>
  <fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf/></cellStyleXfs>
  <cellXfs count="1"><xf xfId="0"/></cellXfs>
</styleSheet>`,
      'xl/worksheets/sheet1.xml': sheetXml(sheetRows(blocks)),
    },
    XLSX_MIME,
  );
}

function buildXls(blocks: DocBlock[], name: string): Blob {
  const rows = sheetRows(blocks)
    .map((row) => {
      const cells = row
        .map((value) => {
          const num = numeric(value);
          if (num !== null) return `<Cell><Data ss:Type="Number">${num}</Data></Cell>`;
          return `<Cell><Data ss:Type="String">${escapeXml(value)}</Data></Cell>`;
        })
        .join('');
      return `<Row>${cells}</Row>`;
    })
    .join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Worksheet ss:Name="${escapeXml(sheetTitle(name))}"><Table>${rows}</Table></Worksheet>
</Workbook>`;
  return new Blob(['\uFEFF', xml], { type: 'application/vnd.ms-excel' });
}

type PdfImage = { width: number; height: number; jpeg: Uint8Array };

/** PDF из JPEG-страниц. Смещения xref проверяются тестом. */
export function buildImagePdf(images: PdfImage[]): Uint8Array {
  if (!images.length) throw new Error('Пустой PDF');

  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  let size = 0;
  const add = (chunk: Uint8Array) => {
    parts.push(chunk);
    size += chunk.length;
  };
  const addText = (text: string) => add(encoder.encode(text));
  const offsets: number[] = [];
  const obj = (id: number, body: string) => {
    offsets[id] = size;
    addText(`${id} 0 obj\n${body}\nendobj\n`);
  };

  addText('%PDF-1.4\n');
  const n = images.length;
  const pageId = (index: number) => 3 + index * 3;
  const contentId = (index: number) => 4 + index * 3;
  const imageId = (index: number) => 5 + index * 3;
  const maxId = imageId(n - 1);

  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${images.map((_, index) => `${pageId(index)} 0 R`).join(' ')}] /Count ${n} >>`);

  images.forEach((image, index) => {
    obj(
      pageId(index),
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Contents ${contentId(index)} 0 R /Resources << /XObject << /Im0 ${imageId(index)} 0 R >> >> >>`,
    );
    const commands = 'q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ';
    obj(contentId(index), `<< /Length ${commands.length} >>\nstream\n${commands}\nendstream`);
    const header = `<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.jpeg.length} >>\nstream\n`;
    offsets[imageId(index)] = size;
    addText(`${imageId(index)} 0 obj\n${header}`);
    add(image.jpeg);
    addText('\nendstream\nendobj\n');
  });

  const xrefAt = size;
  let xref = `xref\n0 ${maxId + 1}\n0000000000 65535 f \n`;
  for (let id = 1; id <= maxId; id += 1) {
    xref += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  }
  addText(`${xref}trailer\n<< /Size ${maxId + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF`);

  const out = new Uint8Array(size);
  let cursor = 0;
  for (const part of parts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  return out;
}

const PAGE_W = 794;
const PAGE_H = 1123;
const MARGIN = 64;
const SCALE = 2;

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const source = text.replace(/\s+/g, ' ').trim();
  if (!source) return [];
  const lines: string[] = [];
  let line = '';

  const pushWord = (word: string) => {
    if (ctx.measureText(word).width <= maxWidth) {
      line = word;
      return;
    }
    let chunk = '';
    for (const char of word) {
      const next = chunk + char;
      if (chunk && ctx.measureText(next).width > maxWidth) {
        lines.push(chunk);
        chunk = char;
      } else {
        chunk = next;
      }
    }
    line = chunk;
  };

  for (const word of source.split(' ')) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    pushWord(word);
  }
  if (line) lines.push(line);
  return lines;
}

function canvasJpeg(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Не удалось собрать PDF'));
          return;
        }
        void blob.arrayBuffer().then((buffer) => resolve(new Uint8Array(buffer)), reject);
      },
      'image/jpeg',
      0.82,
    );
  });
}

async function buildPdf(blocks: DocBlock[]): Promise<Blob> {
  const done: HTMLCanvasElement[] = [];
  const canvas = () => {
    const node = document.createElement('canvas');
    node.width = PAGE_W * SCALE;
    node.height = PAGE_H * SCALE;
    const ctx = node.getContext('2d');
    if (!ctx) throw new Error('Не удалось собрать PDF');
    ctx.scale(SCALE, SCALE);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    return { node, ctx, y: MARGIN };
  };

  let page = canvas();
  const need = (height: number) => {
    if (page.y + height <= PAGE_H - MARGIN) return;
    done.push(page.node);
    page = canvas();
  };
  const contentWidth = PAGE_W - MARGIN * 2;

  const drawText = (text: string, font: string, lineHeight: number, gap: number) => {
    page.ctx.font = font;
    const lines = wrap(page.ctx, plain(text), contentWidth);
    for (const line of lines) {
      need(lineHeight);
      page.ctx.font = font;
      page.ctx.fillStyle = '#111';
      page.ctx.fillText(line, MARGIN, page.y + lineHeight - 4);
      page.y += lineHeight;
    }
    page.y += gap;
  };

  const drawTable = (rows: string[][]) => {
    if (!rows.length) return;
    const cols = Math.max(...rows.map((row) => row.length));
    const width = contentWidth / cols;
    const font = '12px "Times New Roman", Times, serif';
    const lineHeight = 16;
    const pad = 4;
    page.ctx.font = font;
    for (const row of rows) {
      const cells = Array.from({ length: cols }, (_, col) =>
        wrap(page.ctx, plain(row[col] ?? ''), Math.max(8, width - pad * 2)),
      );
      const rowHeight = Math.max(lineHeight, ...cells.map((lines) => Math.max(1, lines.length) * lineHeight)) + pad * 2;
      need(Math.min(rowHeight, PAGE_H - MARGIN * 2));
      page.ctx.font = font;
      cells.forEach((lines, col) => {
        const x = MARGIN + col * width;
        page.ctx.strokeStyle = '#222';
        page.ctx.lineWidth = 1;
        page.ctx.strokeRect(x, page.y, width, rowHeight);
        page.ctx.fillStyle = '#111';
        lines.forEach((line, lineIndex) => {
          page.ctx.fillText(line, x + pad, page.y + pad + 12 + lineIndex * lineHeight);
        });
      });
      page.y += rowHeight;
    }
    page.y += 12;
  };

  for (const block of blocks) {
    if (block.kind === 'h') {
      const size = block.level === 1 ? 22 : block.level === 2 ? 18 : 16;
      drawText(block.text, `bold ${size}px "Times New Roman", Times, serif`, size + 8, 8);
    } else if (block.kind === 'p') {
      drawText(block.text, '14px "Times New Roman", Times, serif', 20, 8);
    } else {
      drawTable(block.rows);
    }
  }
  done.push(page.node);

  const images: PdfImage[] = [];
  for (const node of done) {
    images.push({ width: node.width, height: node.height, jpeg: await canvasJpeg(node) });
  }
  const pdf = buildImagePdf(images);
  return new Blob([pdf.buffer as ArrayBuffer], { type: 'application/pdf' });
}

export async function buildOfficeFile(
  doc: { name: string; blocks: DocBlock[] },
  format: SaveFormat,
): Promise<Blob> {
  if (!doc.blocks.length) throw new Error('В документе нет текста');

  if (format === 'docx') return buildDocx(doc.blocks);
  if (format === 'xlsx') return buildXlsx(doc.blocks, doc.name);
  if (format === 'doc') {
    return new Blob(['\uFEFF', documentHtml(doc.blocks, doc.name, true)], { type: 'application/msword' });
  }
  if (format === 'xls') return buildXls(doc.blocks, doc.name);
  return buildPdf(doc.blocks);
}
