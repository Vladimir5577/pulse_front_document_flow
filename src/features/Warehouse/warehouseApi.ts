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
export const WAREHOUSE_CREDENTIALS_PATH = '/credentials';
export const WAREHOUSE_LOSSES_PATH = '/reports/losses';
export const WAREHOUSE_LOSSES_XLSX_PATH = '/reports/losses.xlsx';

export function warehouseHoldingPath(id: number): string {
  return `${WAREHOUSE_HOLDINGS_PATH}/${id}`;
}

/**
 * Раскрытие секрета — единственная точка API, где пароль покидает сервер.
 * Только админ, каждый вызов пишется в аудит. Значение хранить дольше показа нельзя:
 * ни в redux, ни в localStorage, ни в логах.
 */
export function warehouseCredentialRevealPath(id: number): string {
  return `${WAREHOUSE_CREDENTIALS_PATH}/${id}/reveal`;
}
