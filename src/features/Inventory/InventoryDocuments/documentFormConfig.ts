import type { CreatableDocumentType } from './constants';

/** Стороны строки по типу документа: у прихода нет `from`, у расхода/списания нет `to`. */
export interface DocumentFormConfig {
  type: CreatableDocumentType;
  /** Заголовок мастера создания. */
  title: string;
  hasFromSide: boolean;
  hasToSide: boolean;
  /** Расход — только номенклатура с `is_consumable: true`. */
  consumableOnly: boolean;
  /** Поля УПД: внешний номер/дата, поставщик, ИНН. */
  hasReceiptFields: boolean;
  /** Поля списания: тип основания и причина. */
  hasWriteoffFields: boolean;
  /** Без скана документ этого типа не провести — показываем зону загрузки с подписью. */
  scanRequiredForPosting: boolean;
}

export const DOCUMENT_FORM_CONFIGS: Record<CreatableDocumentType, DocumentFormConfig> = {
  receipt_upd: {
    type: 'receipt_upd',
    title: 'Приход по УПД',
    hasFromSide: false,
    hasToSide: true,
    consumableOnly: false,
    hasReceiptFields: true,
    hasWriteoffFields: false,
    scanRequiredForPosting: true,
  },
  initial_balance: {
    type: 'initial_balance',
    title: 'Ввод остатков',
    hasFromSide: false,
    hasToSide: true,
    consumableOnly: false,
    hasReceiptFields: false,
    hasWriteoffFields: false,
    scanRequiredForPosting: false,
  },
  transfer: {
    type: 'transfer',
    title: 'Перемещение',
    hasFromSide: true,
    hasToSide: true,
    consumableOnly: false,
    hasReceiptFields: false,
    hasWriteoffFields: false,
    scanRequiredForPosting: false,
  },
  consumption: {
    type: 'consumption',
    title: 'Расход',
    hasFromSide: true,
    hasToSide: false,
    consumableOnly: true,
    hasReceiptFields: false,
    hasWriteoffFields: false,
    scanRequiredForPosting: false,
  },
  writeoff: {
    type: 'writeoff',
    title: 'Списание',
    hasFromSide: true,
    hasToSide: false,
    consumableOnly: false,
    hasReceiptFields: false,
    hasWriteoffFields: true,
    scanRequiredForPosting: true,
  },
};
