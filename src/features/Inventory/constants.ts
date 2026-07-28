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

/**
 * Варианты группировки остатков (`group_by` по контракту).
 *
 * Пустое значение — детальные строки: только в этом режиме видны контур МОЛа и кабинет,
 * ради которых экран и сделан. Поэтому оно же и режим по умолчанию: свёртка скрывает разрезы.
 */
export const INVENTORY_GROUP_BY_CHOICES: readonly { value: InventoryGroupBy; label: string }[] = [
  { value: '', label: 'Детально (все разрезы)' },
  { value: 'nomenclature', label: 'Свернуть по номенклатуре' },
  { value: 'holder', label: 'Свернуть по держателям' },
  { value: 'room', label: 'Свернуть по кабинетам' },
];
