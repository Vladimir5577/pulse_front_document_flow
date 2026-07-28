import type { InventoryDictionaryKey } from '@/types/features/inventory';

export const INVENTORY_API = '/spa/api/inventory';

export function inventoryUrl(path: string, query?: URLSearchParams): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const base = `${INVENTORY_API}${normalizedPath}`;
  if (!query || query.toString() === '') {
    return base;
  }

  return `${base}?${query.toString()}`;
}

/** Пути справочников относительно `INVENTORY_API`. */
export const INVENTORY_DICTIONARY_PATHS: Record<InventoryDictionaryKey, string> = {
  categories: '/categories',
  nomenclature: '/nomenclature',
  rooms: '/rooms',
  warehouses: '/warehouses',
  basisTypes: '/basis-types',
};

/** Ключи массива в ответе списка `{<ресурс>: [...], pagination}`. */
export const INVENTORY_DICTIONARY_RESPONSE_KEYS: Record<InventoryDictionaryKey, string> = {
  categories: 'categories',
  nomenclature: 'nomenclature',
  rooms: 'rooms',
  warehouses: 'warehouses',
  basisTypes: 'basis_types',
};
