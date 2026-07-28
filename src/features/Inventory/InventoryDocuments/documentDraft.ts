import type {
  InventoryDocumentLineInput,
  InventoryNomenclature,
} from '@/types/features/inventory';

/** Черновик одной стороны строки. Держатель — ровно один из пары сотрудник/склад. */
export interface DocumentSideDraft {
  holderKind: 'employee' | 'warehouse';
  /** ID выбранного сотрудника строкой (пустая строка — не выбран). */
  userId: string;
  /** ФИО выбранного сотрудника — только для отображения в пикере, в запрос не уходит. */
  userName: string;
  warehouseId: string;
  roomId: string;
  managingWarehouseId: string;
}

/** Черновик строки документа в мастере создания. */
export interface DocumentLineDraft {
  key: string;
  nomenclature: InventoryNomenclature | null;
  /** Decimal строкой — НЕ приводить к number. */
  quantity: string;
  price: string;
  note: string;
  from: DocumentSideDraft;
  to: DocumentSideDraft;
}

export function createEmptySideDraft(): DocumentSideDraft {
  return {
    holderKind: 'warehouse',
    userId: '',
    userName: '',
    warehouseId: '',
    roomId: '',
    managingWarehouseId: '',
  };
}

let lineKeyCounter = 0;

export function createEmptyLineDraft(): DocumentLineDraft {
  lineKeyCounter += 1;
  return {
    key: `line-${lineKeyCounter}`,
    nomenclature: null,
    quantity: '',
    price: '',
    note: '',
    from: createEmptySideDraft(),
    to: createEmptySideDraft(),
  };
}

/** Decimal строкой: целое или дробное через точку/запятую, строго больше нуля. */
export function isValidQuantity(value: string): boolean {
  const normalized = value.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    return false;
  }

  return Number(normalized) > 0;
}

/** Сторона заполнена: выбран держатель (ровно один из пары). */
export function isSideFilled(side: DocumentSideDraft): boolean {
  return side.holderKind === 'employee'
    ? side.userId.trim() !== ''
    : side.warehouseId !== '';
}

function parseId(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === '') {
    return null;
  }
  const parsed = Number(trimmed);

  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function sideToFlatFields(
  side: DocumentSideDraft,
  prefix: 'from' | 'to',
): Record<string, number | null> {
  return {
    [`${prefix}_holder_user_id`]:
      side.holderKind === 'employee' ? parseId(side.userId) : null,
    [`${prefix}_holder_warehouse_id`]:
      side.holderKind === 'warehouse' ? parseId(side.warehouseId) : null,
    [`${prefix}_room_id`]: parseId(side.roomId),
    [`${prefix}_managing_warehouse_id`]: parseId(side.managingWarehouseId),
  };
}

/** Маппинг черновика строки в плоскую форму запроса (`DocumentDraftService::replaceLines`). */
export function lineDraftToInput(
  line: DocumentLineDraft,
  options: { hasFromSide: boolean; hasToSide: boolean },
): InventoryDocumentLineInput {
  const input: InventoryDocumentLineInput = {
    nomenclature_id: line.nomenclature?.id ?? 0,
    quantity: line.quantity.trim().replace(',', '.'),
  };

  const price = line.price.trim().replace(',', '.');
  if (price !== '') {
    input.price = price;
  }
  if (line.note.trim() !== '') {
    input.note = line.note.trim();
  }
  if (options.hasFromSide) {
    Object.assign(input, sideToFlatFields(line.from, 'from'));
  }
  if (options.hasToSide) {
    Object.assign(input, sideToFlatFields(line.to, 'to'));
  }

  return input;
}
