/** Типы модуля «Инвентаризация» по контракту `dev_docks/spa_api/inventory/Readme_inventory.md`. */

export interface InventoryPagination {
  current_page: number;
  total_pages: number;
  total_items: number;
  items_per_page: number;
}

// ---------------------------------------------------------------------------
// Справочники
// ---------------------------------------------------------------------------

/** Категория ТМЦ (`/spa/api/inventory/categories`). */
export interface InventoryCategory {
  id: number;
  name: string;
  requires_device_card: boolean;
  note: string | null;
}

/** Единицы измерения номенклатуры (value — латиницей, label — русский текст). */
export type InventoryUnitValue =
  | 'PCS'
  | 'SET'
  | 'PACK'
  | 'METER'
  | 'KG'
  | 'LITER'
  | 'PAIR';

export interface InventoryUnit {
  value: InventoryUnitValue;
  label: string;
}

/** Номенклатура (`/spa/api/inventory/nomenclature`). */
export interface InventoryNomenclature {
  id: number;
  name: string;
  category: { id: number; name: string } | null;
  unit: InventoryUnit;
  is_consumable: boolean;
  code_1c: string | null;
  note: string | null;
}

/** Кабинет (`/spa/api/inventory/rooms`). */
export interface InventoryRoom {
  id: number;
  name: string;
  note: string | null;
}

/** Склад отдела (`/spa/api/inventory/warehouses`). */
export interface InventoryWarehouse {
  id: number;
  name: string;
  department: { id: number; name: string } | null;
  responsible: { id: number; fullName: string } | null;
  note: string | null;
}

/** Тип основания списания (`/spa/api/inventory/basis-types`). */
export interface InventoryBasisType {
  id: number;
  name: string;
}

/** Ключи справочников в redux-слайсе. */
export type InventoryDictionaryKey =
  | 'categories'
  | 'nomenclature'
  | 'rooms'
  | 'warehouses'
  | 'basisTypes';

export interface InventoryDictionaryItemMap {
  categories: InventoryCategory;
  nomenclature: InventoryNomenclature;
  rooms: InventoryRoom;
  warehouses: InventoryWarehouse;
  basisTypes: InventoryBasisType;
}

// ---------------------------------------------------------------------------
// Остатки
// ---------------------------------------------------------------------------

/** Держатель ТМЦ: сотрудник или склад отдела. */
export interface InventoryStockHolder {
  type: 'employee' | 'warehouse';
  id: number;
  name: string;
}

/** Строка остатков (`/spa/api/inventory/stock`, `/stock/my`). */
export interface InventoryStockRow {
  nomenclature: InventoryNomenclature;
  holder: InventoryStockHolder;
  /** Контур МОЛа (склад-источник выдачи). Отсутствует в свёрнутых выборках. */
  managingWarehouse?: { id: number; name: string } | null;
  room?: { id: number; name: string } | null;
  /** Количество строкой (decimal, «как в 1С»). */
  quantity: string;
}

export type InventoryGroupBy = 'nomenclature' | 'holder' | 'room';

// ---------------------------------------------------------------------------
// Redux state
// ---------------------------------------------------------------------------

export interface InventoryDictionaryState<T> {
  items: T[];
  pagination: InventoryPagination | null;
  search: string;
  page: number;
  loading: boolean;
  error: string | null;
}

export type InventoryDictionariesState = {
  [K in InventoryDictionaryKey]: InventoryDictionaryState<InventoryDictionaryItemMap[K]>;
};

export interface InventoryStockState {
  rows: InventoryStockRow[];
  pagination: InventoryPagination | null;
  search: string;
  categoryId: string;
  warehouseId: string;
  groupBy: InventoryGroupBy;
  page: number;
  loading: boolean;
  error: string | null;

  /** «Моё имущество» (`GET /stock/my`, свёрнуто по правилу свёртки). */
  my: {
    rows: InventoryStockRow[];
    loading: boolean;
    error: string | null;
  };
}
