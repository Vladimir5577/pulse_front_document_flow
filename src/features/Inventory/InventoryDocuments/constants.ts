import type {
  InventoryDocumentStatusValue,
  InventoryDocumentTypeValue,
} from '@/types/features/inventory';

/** Типы документов, которые можно создать вручную (сторно создаёт только сервер). */
export const CREATABLE_DOCUMENT_TYPES = [
  'receipt_upd',
  'initial_balance',
  'transfer',
  'consumption',
  'writeoff',
] as const satisfies readonly InventoryDocumentTypeValue[];

export type CreatableDocumentType = (typeof CREATABLE_DOCUMENT_TYPES)[number];

/** Локальные названия типов для фильтров и меню «Создать» (в списке сервер отдаёт label). */
export const DOCUMENT_TYPE_LABELS: Record<InventoryDocumentTypeValue, string> = {
  receipt_upd: 'Приход по УПД',
  initial_balance: 'Ввод остатков',
  transfer: 'Перемещение',
  consumption: 'Расход',
  writeoff: 'Списание',
  reversal: 'Сторно',
};

export const DOCUMENT_STATUS_CHOICES: readonly {
  value: InventoryDocumentStatusValue;
  label: string;
}[] = [
  { value: 'draft', label: 'Черновик' },
  { value: 'posted', label: 'Проведён' },
  { value: 'reversed', label: 'Сторнирован' },
];

/** Цвет чипа статуса: черновик — серый, проведён — зелёный, сторнирован — красный. */
export const DOCUMENT_STATUS_CHIP_COLORS: Record<
  InventoryDocumentStatusValue,
  'default' | 'success' | 'danger'
> = {
  draft: 'default',
  posted: 'success',
  reversed: 'danger',
};
