import type { InventoryGroupBy, InventoryUnitValue } from '@/types/features/inventory';

/** Единицы измерения номенклатуры (value — латиницей по контракту). */
export const INVENTORY_UNIT_CHOICES: readonly { value: InventoryUnitValue; label: string }[] = [
  { value: 'PCS', label: 'шт' },
  { value: 'SET', label: 'компл' },
  { value: 'PACK', label: 'упак' },
  { value: 'METER', label: 'м' },
  { value: 'KG', label: 'кг' },
  { value: 'LITER', label: 'л' },
  { value: 'PAIR', label: 'пара' },
];

/** Варианты группировки остатков (`group_by` по контракту). */
export const INVENTORY_GROUP_BY_CHOICES: readonly { value: InventoryGroupBy; label: string }[] = [
  { value: 'nomenclature', label: 'По номенклатуре' },
  { value: 'holder', label: 'По держателям' },
  { value: 'room', label: 'По кабинетам' },
];
