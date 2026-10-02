import { triggerBrowserDownload } from '@/lib/download';
import { formatDate } from '@/lib/utils';
import type { PurchaseCategory, PurchaseDetail, PurchaseItem } from '@/types/features/purchases';

import { formatPurchaseAmount, formatPurchaseNumber } from './utils';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function htmlMultiline(value: string): string {
  return escapeHtml(value).replace(/\r\n/g, '\n').replace(/\n/g, '<br>');
}

function present(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function itemQty(item: PurchaseItem): number {
  if (item.excluded) {
    return Number(item.quantity);
  }
  return item.approvedQuantity !== null
    ? Number(item.approvedQuantity)
    : Number(item.quantity);
}

function itemSum(item: PurchaseItem): number | null {
  if (item.excluded) {
    return null;
  }
  return itemQty(item) * Number(item.estimatedPrice);
}

export type PurchaseMemoGroup = {
  categoryId: number;
  categoryName: string;
  rows: { item: PurchaseItem; index: number }[];
};

export const OTHER_CATEGORY_ID = 0;

export function groupPurchaseItems(
  items: PurchaseItem[],
  categories: PurchaseCategory[],
): { categoryId: number; categoryName: string; items: PurchaseItem[] }[] {
  const order: number[] = [];
  const byId = new Map<number, PurchaseItem[]>();

  for (const item of items) {
    const category = item.categoryItemId
      ? categories.find((entry) =>
        entry.items.some((catalogItem) => catalogItem.id === item.categoryItemId),
      )
      : undefined;
    const id = category?.id ?? OTHER_CATEGORY_ID;
    if (!byId.has(id)) {
      order.push(id);
      byId.set(id, []);
    }
    byId.get(id)!.push(item);
  }

  return order.map((id) => ({
    categoryId: id,
    categoryName:
      id === OTHER_CATEGORY_ID
        ? 'Прочее'
        : (categories.find((entry) => entry.id === id)?.name ?? 'Прочее'),
    items: byId.get(id)!,
  }));
}

export function numberedPurchaseMemoGroups(
  items: PurchaseItem[],
  categories: PurchaseCategory[],
): PurchaseMemoGroup[] {
  const groups = groupPurchaseItems(items, categories);
  return groups.map((group, groupIndex) => {
    const priorCount = groups
      .slice(0, groupIndex)
      .reduce((sum, entry) => sum + entry.items.length, 0);
    return {
      categoryId: group.categoryId,
      categoryName: group.categoryName,
      rows: group.items.map((item, lineIndex) => ({
        item,
        index: priorCount + lineIndex + 1,
      })),
    };
  });
}

export function buildPurchaseMemoHtmlForDetail(
  detail: PurchaseDetail,
  categories: PurchaseCategory[],
): string {
  const groups = numberedPurchaseMemoGroups(detail.items, categories);
  return buildPurchaseMemoHtml(
    detail,
    groups,
    groups.some((group) => group.categoryId !== OTHER_CATEGORY_ID),
    { toolbar: false },
  );
}

export function buildPurchaseMemoHtml(
  detail: PurchaseDetail,
  groups: PurchaseMemoGroup[],
  showGroups: boolean,
  options?: { toolbar?: boolean },
): string {
  const org = present(detail.organization.path) ?? present(detail.organization.name);
  const author = present(detail.createdBy?.name);
  const authorPosition = present(detail.createdBy?.position);
  const date = present(detail.createdAt) ? formatDate(detail.createdAt) : formatDate(new Date().toISOString());

  const rows: string[] = [];
  const addRow = (label: string, value: string | null) => {
    if (!value) {
      return;
    }
    rows.push(
      `<tr><th>${escapeHtml(label)}</th><td>${htmlMultiline(value)}</td></tr>`,
    );
  };

  addRow('Название', present(detail.title));
  addRow('Департамент', org);
  addRow(
    'Заявитель',
    author ? (authorPosition ? `${author}, ${authorPosition}` : author) : null,
  );
  addRow('Исполнитель', present(detail.executor?.name));
  addRow('Поставщик', present(detail.supplier));
  addRow('Срок поставки', present(detail.dueDate) ? formatDate(detail.dueDate) : null);
  addRow('Сумма', formatPurchaseAmount(detail.totalAmount));
  addRow('Категория', present(detail.category?.name));
  addRow('Описание', present(detail.description));
  addRow('Техническое задание', present(detail.technicalSpec));

  const itemRows = groups.flatMap((group) => {
    const header =
      showGroups
        ? `<tr class="group"><td colspan="5">${escapeHtml(group.categoryName)}</td></tr>`
        : '';
    const lines = group.rows
      .map(({ item, index }) => {
        const sum = itemSum(item);
        const note = item.excluded ? ' <span class="muted">(снята директором)</span>' : '';
        const description = present(item.description)
          ? `<div class="note">${htmlMultiline(item.description!)}</div>`
          : '';
        return `<tr class="${item.excluded ? 'excluded' : ''}">
          <td class="num">${index}</td>
          <td>${escapeHtml(item.name)}${note}${description}</td>
          <td class="num">${itemQty(item)}</td>
          <td class="num">${formatPurchaseNumber(Number(item.estimatedPrice))}</td>
          <td class="num">${sum === null ? '—' : formatPurchaseNumber(sum)}</td>
        </tr>`;
      })
      .join('');
    return header + lines;
  }).join('');

  const toolbar =
    options?.toolbar === false
      ? ''
      : '<div class="noprint"><button type="button" onclick="window.print()">Печать</button></div>';

  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <title>Служебная записка — заявка №${detail.id}</title>
  <style>
    /* margin: 0 — иначе Chrome печатает дату, заголовок, URL и номер страницы */
    @page { size: A4; margin: 0; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      color: #111;
      font: 14pt "Times New Roman", Times, serif;
    }
    .print-frame { width: 100%; border-collapse: collapse; }
    .print-frame > thead > tr > td,
    .print-frame > tfoot > tr > td,
    .print-frame > tbody > tr > td { padding: 0; border: none; vertical-align: top; }
    .print-gap { height: 0; }
    @media screen {
      .print-frame > thead,
      .print-frame > tfoot { display: none; }
    }
    .sheet { max-width: 190mm; margin: 0 auto; padding: 8mm 4mm; }
    .to {
      width: 55%;
      margin-left: auto;
      text-align: left;
      margin-bottom: 18pt;
      line-height: 1.35;
    }
    h1 {
      font-size: 16pt;
      font-weight: bold;
      text-align: center;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin: 24pt 0 6pt;
    }
    .meta { text-align: center; margin: 0 0 18pt; }
    .lead { margin: 0 0 16pt; text-align: justify; }
    table.fields { width: 100%; border-collapse: collapse; margin-bottom: 16pt; }
    table.fields th {
      width: 38%;
      padding: 4pt 10pt 4pt 0;
      font-weight: normal;
      text-align: left;
      vertical-align: top;
      color: #333;
    }
    table.fields td { padding: 4pt 0; vertical-align: top; }
    table.items { width: 100%; border-collapse: collapse; margin: 8pt 0 16pt; font-size: 12pt; }
    table.items th, table.items td {
      border: 1px solid #222;
      padding: 4pt 6pt;
      vertical-align: top;
    }
    table.items th { font-weight: bold; text-align: center; background: #f3f3f3; }
    table.items .num { text-align: right; white-space: nowrap; }
    table.items tr.group td { font-weight: bold; background: #efefef; }
    table.items .note { margin-top: 4pt; font-size: 11pt; }
    .excluded td { color: #555; text-decoration: line-through; }
    .excluded .note, .excluded .muted { text-decoration: none; }
    .muted { color: #555; font-size: 11pt; }
    h2 { font-size: 14pt; margin: 18pt 0 8pt; }
    .signs { margin-top: 28pt; width: 100%; border-collapse: collapse; }
    .signs td { padding: 16pt 0 0; width: 50%; vertical-align: top; }
    .line { border-bottom: 1px solid #111; height: 18pt; margin: 10pt 0 4pt; }
    .cap { font-size: 11pt; }
    @media print {
      .print-gap { height: 20mm; }
      .sheet { max-width: none; margin: 0; padding: 0 15mm 0 25mm; }
      .noprint { display: none !important; }
    }
    .noprint {
      position: sticky; top: 0; padding: 8px 12px;
      font: 13px sans-serif; background: #f4f4f4; border-bottom: 1px solid #ccc;
    }
    .noprint button { font: 13px sans-serif; padding: 6px 12px; }
  </style>
</head>
<body>
  ${toolbar}
  <table class="print-frame">
    <thead><tr><td><div class="print-gap"></div></td></tr></thead>
    <tfoot><tr><td><div class="print-gap"></div></td></tr></tfoot>
    <tbody><tr><td>
  <div class="sheet">
    <div class="to">
      Начальнику отдела<br>
      ${org ? escapeHtml(org) : '______________________________'}<br>
      ${author ? `от ${escapeHtml(author)}${authorPosition ? `, ${escapeHtml(authorPosition)}` : ''}` : ''}
    </div>
    <h1>Служебная записка</h1>
    <p class="meta">по заявке на закупку №${detail.id} от ${escapeHtml(date)}</p>
    <p class="lead">
      Прошу рассмотреть и согласовать закупку${present(detail.title) ? `: ${escapeHtml(present(detail.title)!)}` : ''}.
    </p>
    <table class="fields">${rows.join('')}</table>
    <h2>Позиции</h2>
    ${
  groups.length === 0
    ? '<p>Позиции не добавлены.</p>'
    : `<table class="items">
        <thead>
          <tr>
            <th>№</th>
            <th>Наименование</th>
            <th>Кол-во</th>
            <th>Цена, ₽</th>
            <th>Итого, ₽</th>
          </tr>
        </thead>
        <tbody>
          ${itemRows}
          <tr>
            <td colspan="4"><b>Итого</b></td>
            <td class="num"><b>${formatPurchaseNumber(detail.totalAmount)}</b></td>
          </tr>
        </tbody>
      </table>`
}
    <table class="signs">
      <tr>
        <td>
          <div>Заявитель</div>
          <div class="line"></div>
          <div class="cap">${author ? escapeHtml(author) : ''}</div>
        </td>
        <td>
          <div>Начальник отдела</div>
          <div class="line"></div>
          <div class="cap">подпись, расшифровка, дата</div>
        </td>
      </tr>
    </table>
  </div>
    </td></tr></tbody>
  </table>
</body>
</html>`;
}

export type PurchaseMemoDownloadFormat = 'docx' | 'xlsx';

const MEMO_DOWNLOAD_MIME: Record<PurchaseMemoDownloadFormat, string> = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const SS_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const PKG_NS = 'http://schemas.openxmlformats.org/package/2006/relationships';
const CT_NS = 'http://schemas.openxmlformats.org/package/2006/content-types';
const OD_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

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
  const space = /^(?:\s|\u00A0)|(?:\s|\u00A0)$/.test(value) || value.includes('\n')
    ? ' xml:space="preserve"'
    : '';
  return `<${tag}${space}>${escaped}</${tag}>`;
}

function memoRoot(html: string): Element {
  const document = new DOMParser().parseFromString(html, 'text/html');
  return document.querySelector('.sheet') ?? document.body;
}

function wordRuns(node: Node, rPrInner = ''): string {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? '';
    if (!text) return '';
    const pr = rPrInner ? `<w:rPr>${rPrInner}</w:rPr>` : '';
    return `<w:r>${pr}${xmlT(text, 'w:t')}</w:r>`;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  if (tag === 'br') return '<w:r><w:br/></w:r>';
  const next =
    rPrInner +
    (tag === 'b' || tag === 'strong' ? '<w:b/>' : '') +
    (el.classList.contains('muted') ? '<w:color w:val="555555"/><w:sz w:val="22"/>' : '');
  const kids = Array.from(el.childNodes).map((child) => wordRuns(child, next)).join('');
  if (tag === 'div' || tag === 'p') {
    return `<w:r><w:br/></w:r>${kids}`;
  }
  return kids;
}

function wordParagraph(el: Element, pPr: string, rPrInner = ''): string {
  const runs = Array.from(el.childNodes).map((child) => wordRuns(child, rPrInner)).join('');
  return `<w:p>${pPr ? `<w:pPr>${pPr}</w:pPr>` : ''}${runs || '<w:r><w:t/></w:r>'}</w:p>`;
}

function wordTable(table: HTMLTableElement): string {
  const bordered = table.classList.contains('items');
  const colCount = Math.max(
    1,
    ...Array.from(table.rows).map((row) =>
      Array.from(row.cells).reduce((sum, cell) => sum + (cell.colSpan || 1), 0),
    ),
  );
  const borders = bordered
    ? `<w:tblBorders>${
      ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
        .map((edge) => `<w:${edge} w:val="single" w:sz="4" w:space="0" w:color="222222"/>`)
        .join('')
    }</w:tblBorders>`
    : '';
  const rows = Array.from(table.rows)
    .map((row) => {
      const strike = row.classList.contains('excluded') ? '<w:strike/>' : '';
      const shade = row.classList.contains('group') ? 'EFEFEF' : '';
      const cells = Array.from(row.cells)
        .map((cell) => {
          const header = cell.tagName === 'TH' && cell.closest('thead') !== null;
          const span = cell.colSpan > 1 ? `<w:gridSpan w:val="${cell.colSpan}"/>` : '';
          const fill = header ? 'F3F3F3' : shade;
          const align = header
            ? 'center'
            : cell.classList.contains('num')
              ? 'right'
              : '';
          const pPr = align ? `<w:jc w:val="${align}"/>` : '';
          const rPr = (header ? '<w:b/>' : '') + strike;
          return `<w:tc><w:tcPr>${span}${
            fill ? `<w:shd w:val="clear" w:fill="${fill}"/>` : ''
          }<w:vAlign w:val="top"/></w:tcPr>${wordParagraph(cell, pPr, rPr)}</w:tc>`;
        })
        .join('');
      return `<w:tr>${cells}</w:tr>`;
    })
    .join('');
  return `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/>${borders}</w:tblPr><w:tblGrid>${
    Array.from({ length: colCount }, () => `<w:gridCol w:w="${Math.floor(9000 / colCount)}"/>`).join('')
  }</w:tblGrid>${rows}</w:tbl>`;
}

function wordDocumentXml(html: string): string {
  const parts: string[] = [];
  for (const child of Array.from(memoRoot(html).children)) {
    if (child.classList.contains('noprint')) continue;
    if (child.tagName === 'TABLE') {
      parts.push(wordTable(child as HTMLTableElement));
      continue;
    }
    const pPr =
      child.tagName === 'H1' || child.classList.contains('meta')
        ? '<w:jc w:val="center"/>'
        : child.classList.contains('lead')
          ? '<w:jc w:val="both"/>'
          : child.classList.contains('to')
            ? '<w:ind w:left="3600"/>'
            : '';
    const rPr = child.tagName === 'H1' || child.tagName === 'H2' ? '<w:b/>' : '';
    parts.push(wordParagraph(child, pPr, rPr));
  }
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

function parseRuNumber(raw: string): number | null {
  const normalized = raw.replace(/\u00A0/g, '').replace(/\s/g, '').replace(',', '.');
  if (!/^-?\d+(?:\.\d+)?$/.test(normalized)) return null;
  return Number(normalized);
}

function blockText(el: Element): string {
  const parts: string[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      parts.push(node.textContent ?? '');
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const child = node as Element;
    if (child.tagName === 'BR') {
      parts.push('\n');
      return;
    }
    if ((child.tagName === 'DIV' || child.tagName === 'P') && parts.length && !parts[parts.length - 1].endsWith('\n')) {
      parts.push('\n');
    }
    Array.from(child.childNodes).forEach(walk);
  };
  walk(el);
  return parts.join('').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

function sheetXml(html: string): string {
  const merges: string[] = [];
  const rowsXml: string[] = [];
  let rowIndex = 0;

  const pushCells = (cells: { text: string; span?: number; num?: number | null }[]) => {
    rowIndex += 1;
    let col = 0;
    const xml = cells
      .map((cell) => {
        const span = cell.span ?? 1;
        const ref = `${colLetter(col)}${rowIndex}`;
        if (span > 1) merges.push(`${ref}:${colLetter(col + span - 1)}${rowIndex}`);
        col += span;
        if (cell.num !== null && cell.num !== undefined) {
          return `<c r="${ref}"><v>${cell.num}</v></c>`;
        }
        if (!cell.text) return '';
        return `<c r="${ref}" t="inlineStr"><is>${xmlT(cell.text, 't')}</is></c>`;
      })
      .join('');
    rowsXml.push(`<row r="${rowIndex}">${xml}</row>`);
  };

  for (const child of Array.from(memoRoot(html).children)) {
    if (child.classList.contains('noprint')) continue;
    if (child.tagName === 'TABLE') {
      for (const row of Array.from((child as HTMLTableElement).rows)) {
        pushCells(
          Array.from(row.cells).map((cell) => ({
            text: blockText(cell),
            span: cell.colSpan > 1 ? cell.colSpan : undefined,
            num: cell.classList.contains('num') ? parseRuNumber(blockText(cell)) : null,
          })),
        );
      }
      pushCells([]);
      continue;
    }
    pushCells([{ text: blockText(child) }]);
  }

  const mergeXml = merges.length
    ? `<mergeCells count="${merges.length}">${merges.map((ref) => `<mergeCell ref="${ref}"/>`).join('')}</mergeCells>`
    : '';

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="${SS_NS}">
  <cols>
    <col min="1" max="1" width="8" customWidth="1"/>
    <col min="2" max="2" width="42" customWidth="1"/>
    <col min="3" max="6" width="14" customWidth="1"/>
  </cols>
  <sheetData>${rowsXml.join('')}</sheetData>
  ${mergeXml}
</worksheet>`;
}

async function zipOffice(files: Record<string, string>, mime: string): Promise<Blob> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  for (const [path, content] of Object.entries(files)) {
    zip.file(path, content);
  }
  return zip.generateAsync({ type: 'blob', mimeType: mime, compression: 'DEFLATE' });
}

/** Настоящие OOXML: HTML-as-.docx/.xlsx Word/Excel не откроют. jszip уже в зависимостях. */
export async function buildPurchaseMemoOfficeFile(
  html: string,
  format: PurchaseMemoDownloadFormat,
): Promise<Blob> {
  if (format === 'docx') {
    return zipOffice(
      {
        '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="${CT_NS}">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`,
        '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${PKG_NS}">
  <Relationship Id="rId1" Type="${OD_REL}/officeDocument" Target="word/document.xml"/>
</Relationships>`,
        'word/_rels/document.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${PKG_NS}">
  <Relationship Id="rId1" Type="${OD_REL}/styles" Target="styles.xml"/>
</Relationships>`,
        'word/styles.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="${W_NS}">
  <w:docDefaults><w:rPrDefault><w:rPr>
    <w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>
    <w:sz w:val="28"/><w:szCs w:val="28"/>
  </w:rPr></w:rPrDefault></w:docDefaults>
</w:styles>`,
        'word/document.xml': wordDocumentXml(html),
      },
      MEMO_DOWNLOAD_MIME.docx,
    );
  }

  return zipOffice(
    {
      '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="${CT_NS}">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`,
      '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${PKG_NS}">
  <Relationship Id="rId1" Type="${OD_REL}/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
      'xl/workbook.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="${SS_NS}" xmlns:r="${OD_REL}">
  <sheets><sheet name="Служебная записка" sheetId="1" r:id="rId1"/></sheets>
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
      'xl/worksheets/sheet1.xml': sheetXml(html),
    },
    MEMO_DOWNLOAD_MIME.xlsx,
  );
}

export async function downloadPurchaseMemo(
  html: string,
  purchaseId: number,
  format: PurchaseMemoDownloadFormat = 'docx',
): Promise<void> {
  triggerBrowserDownload(
    await buildPurchaseMemoOfficeFile(html, format),
    `Служебная_записка_заявка_${purchaseId}.${format}`,
  );
}
