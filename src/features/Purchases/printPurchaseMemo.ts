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
    'Автор',
    author ? (authorPosition ? `${author}, ${authorPosition}` : author) : null,
  );
  addRow('Исполнитель', present(detail.executor?.name));
  addRow('Поставщик', present(detail.supplier));
  addRow('Срок поставки', present(detail.dueDate) ? formatDate(detail.dueDate) : null);
  addRow('Сумма', formatPurchaseAmount(detail.totalAmount));
  addRow('Категория', present(detail.category?.name));
  if (detail.priority.value === 'URGENT') {
    addRow('Срочность', 'Срочно');
  }
  addRow('Описание', present(detail.description));
  addRow('Техническое задание', present(detail.technicalSpec));

  const itemRows = groups.flatMap((group) => {
    const header =
      showGroups
        ? `<tr class="group"><td colspan="6">${escapeHtml(group.categoryName)}</td></tr>`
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
          <td>${escapeHtml(item.unit)}</td>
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
    @page { size: A4; margin: 20mm 15mm 20mm 25mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      color: #111;
      font: 14pt "Times New Roman", Times, serif;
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
      .sheet { padding: 0; }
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
            <th>Ед.</th>
            <th>Цена, ₽</th>
            <th>Итого, ₽</th>
          </tr>
        </thead>
        <tbody>
          ${itemRows}
          <tr>
            <td colspan="5"><b>Итого</b></td>
            <td class="num"><b>${formatPurchaseNumber(detail.totalAmount)}</b></td>
          </tr>
        </tbody>
      </table>`
    }
    <table class="signs">
      <tr>
        <td>
          <div>Автор</div>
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
</body>
</html>`;
}

export type PurchaseMemoDownloadFormat = 'doc' | 'xls';

const MEMO_DOWNLOAD_MIME: Record<PurchaseMemoDownloadFormat, string> = {
  doc: 'application/msword;charset=utf-8',
  xls: 'application/vnd.ms-excel;charset=utf-8',
};

/** Word/Excel открывают HTML-as-.doc/.xls без библиотеки; BOM — чтобы кириллица не поехала. */
export function downloadPurchaseMemo(
  html: string,
  purchaseId: number,
  format: PurchaseMemoDownloadFormat = 'doc',
): void {
  triggerBrowserDownload(
    new Blob(['\ufeff', html], { type: MEMO_DOWNLOAD_MIME[format] }),
    `Служебная_записка_заявка_${purchaseId}.${format}`,
  );
}
