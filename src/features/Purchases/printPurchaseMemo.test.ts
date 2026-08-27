import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';

import type { PurchaseDetail, PurchaseItem } from '@/types/features/purchases';

import { buildPurchaseMemoHtml, buildPurchaseMemoOfficeFile } from './printPurchaseMemo';

const item = (partial: Partial<PurchaseItem> & Pick<PurchaseItem, 'name'>): PurchaseItem => ({
  id: 1,
  description: null,
  quantity: '1',
  unit: 'шт',
  estimatedPrice: '0',
  position: 1,
  categoryItemId: null,
  excluded: false,
  approvedQuantity: null,
  ...partial,
});

const detail = {
  id: 10,
  title: 'Ноутбук <script>',
  status: { value: 'ON_APPROVAL', label: 'На согласовании' },
  priority: { value: 'NORMAL', label: 'Обычная' },
  organization: { id: 1, name: 'ИНФОРМАЦИОННО-ТЕХНИЧЕСКИЙ ОТДЕЛ', path: null },
  category: null,
  law: { value: 'FZ_223', label: '223-ФЗ' },
  method: { value: 'SINGLE', label: 'Единственный поставщик' },
  description: 'Хороший ноутбук',
  createdBy: { id: 1, name: 'Еськов Сергей', position: null },
  executor: { id: null, name: null },
  totalAmount: 0,
  itemsCount: 1,
  createdAs: { value: 'FAST', label: 'Быстрая' },
  route: { templateId: 1, name: 'Маршрут' },
  currentStage: null,
  myApprovedTaskId: null,
  dueDate: null,
  createdAt: '2026-08-24T09:00:00',
  updatedAt: null,
  technicalSpec: null,
  supplier: null,
  stages: [],
  items: [],
  comments: [],
  history: [],
  files: [],
  actions: {} as PurchaseDetail['actions'],
} as PurchaseDetail;

describe('buildPurchaseMemoHtml', () => {
  it('skips empty fields, law and method; keeps description and item note', () => {
    const html = buildPurchaseMemoHtml(
      detail,
      [
        {
          categoryId: 0,
          categoryName: 'Прочее',
          rows: [{ item: item({ name: 'Ноутбук', description: 'Хороший Ноутбук' }), index: 1 }],
        },
      ],
      false,
    );

    expect(html).toContain('Служебная записка');
    expect(html).toContain('заявке на закупку №10');
    expect(html).toContain('Еськов Сергей');
    expect(html).toContain('ИНФОРМАЦИОННО-ТЕХНИЧЕСКИЙ ОТДЕЛ');
    expect(html).toContain('Хороший ноутбук');
    expect(html).toContain('Хороший Ноутбук');
    expect(html).toContain('Ноутбук &lt;script&gt;');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('223-ФЗ');
    expect(html).not.toContain('Единственный поставщик');
    expect(html).not.toContain('Исполнитель');
    expect(html).not.toContain('Поставщик');
    expect(html).not.toContain('Срок поставки');
    expect(html).not.toContain('Категория закупки');
  });

  it('packs a real docx/xlsx zip from the same memo html', async () => {
    const html = buildPurchaseMemoHtml(
      detail,
      [
        {
          categoryId: 0,
          categoryName: 'Прочее',
          rows: [{ item: item({ name: 'Ноутбук <script>', estimatedPrice: '1000', quantity: '2' }), index: 1 }],
        },
      ],
      false,
      { toolbar: false },
    );

    const docx = await JSZip.loadAsync(await buildPurchaseMemoOfficeFile(html, 'docx'));
    const word = await docx.file('word/document.xml')!.async('string');
    expect(word).toContain('Служебная записка');
    expect(word).toContain('Ноутбук &lt;script&gt;');
    expect(word).not.toContain('<script>');

    const xlsx = await JSZip.loadAsync(await buildPurchaseMemoOfficeFile(html, 'xlsx'));
    const sheet = await xlsx.file('xl/worksheets/sheet1.xml')!.async('string');
    expect(sheet).toContain('Служебная записка');
    expect(sheet).toContain('Ноутбук &lt;script&gt;');
    expect(sheet).toContain('<v>2000</v>');
  });
});
