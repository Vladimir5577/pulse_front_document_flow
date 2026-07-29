/** Пути API модуля «Инвентаризация» (go_warehouse_service). */

export const WAREHOUSE_API = '/spa/api/warehouse';

export function warehouseUrl(path: string, query?: URLSearchParams): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const base = `${WAREHOUSE_API}${normalizedPath}`;
  if (!query || query.toString() === '') {
    return base;
  }

  return `${base}?${query.toString()}`;
}

export const WAREHOUSE_HOLDINGS_PATH = '/holdings';
export const WAREHOUSE_ROOMS_PATH = '/rooms';
export const WAREHOUSE_IMPORT_PATH = '/import';
export const WAREHOUSE_ITEMS_PATH = '/items';
export const WAREHOUSE_WAREHOUSES_PATH = '/warehouses';
export const WAREHOUSE_CREDENTIALS_PATH = '/credentials';
/**
 * Отчёт о ротации — отдельная константа, а не `warehouseCredentialPath('to-rotate')`.
 * На бэкенде маршрут объявлен ДО `/{id}` именно потому, что иначе chi принял бы
 * «to-rotate» за идентификатор; собирать его через билдер id значило бы
 * воспроизводить эту же ловушку на фронте.
 */
export const WAREHOUSE_CREDENTIALS_TO_ROTATE_PATH = '/credentials/to-rotate';
export const WAREHOUSE_LOSSES_PATH = '/reports/losses';
export const WAREHOUSE_LOSSES_XLSX_PATH = '/reports/losses.xlsx';
export const WAREHOUSE_SUMMARY_PATH = '/reports/summary';

export function warehouseHoldingPath(id: number): string {
  return `${WAREHOUSE_HOLDINGS_PATH}/${id}`;
}

export function warehouseItemPath(id: number): string {
  return `${WAREHOUSE_ITEMS_PATH}/${id}`;
}

export function warehouseWarehousePath(id: number): string {
  return `${WAREHOUSE_WAREHOUSES_PATH}/${id}`;
}

export function warehouseCredentialPath(id: number): string {
  return `${WAREHOUSE_CREDENTIALS_PATH}/${id}`;
}

/**
 * Раскрытие секрета — единственная точка API, где пароль покидает сервер.
 * Только админ, каждый вызов пишется в аудит. Значение хранить дольше показа нельзя:
 * ни в redux, ни в localStorage, ни в логах.
 */
export function warehouseCredentialRevealPath(id: number): string {
  return `${WAREHOUSE_CREDENTIALS_PATH}/${id}/reveal`;
}
