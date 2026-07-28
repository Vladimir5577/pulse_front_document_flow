import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/config';
import {
  INVENTORY_REPORT_CONSUMPTION_PATH,
  INVENTORY_REPORT_MOVEMENTS_PATH,
  INVENTORY_REPORT_STOCK_BY_DEPARTMENT_PATH,
  inventoryUrl,
} from '@/features/Inventory/inventoryApi';
import { apiFetch } from '@/lib/api';
import type { RootState } from '@/redux/store';
import type {
  InventoryConsumptionReportRow,
  InventoryMovement,
  InventoryPagination,
  InventoryReportPeriod,
  InventoryStockByDepartmentRow,
} from '@/types/features/inventory';
import type { AppDispatch } from '../store';
import {
  inventoryConsumptionFetch,
  inventoryConsumptionFetchError,
  inventoryConsumptionFetched,
  inventoryMovementsFetch,
  inventoryMovementsFetchError,
  inventoryMovementsFetched,
  inventoryStockByDepartmentFetch,
  inventoryStockByDepartmentFetchError,
  inventoryStockByDepartmentFetched,
  type InventoryReportsRootState,
} from './inventoryReportsSlice';

function authHeaders(state: RootState): HeadersInit {
  return { Authorization: `Bearer ${state.auth.accessToken}` };
}

function reportsState(state: RootState) {
  return (state as InventoryReportsRootState).inventoryReports;
}

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : 'An unknown error occurred';
}

/**
 * Даты в query добавляем только заполненные: пустые серверу не нужны —
 * без них он сам берёт последние 30 дней и возвращает фактический `period`.
 */
function appendPeriod(query: URLSearchParams, filters: { from: string; to: string }): void {
  if (filters.from !== '') {
    query.set('from', filters.from);
  }
  if (filters.to !== '') {
    query.set('to', filters.to);
  }
}

/** Остатки в разрезе подразделений — срез на текущий момент, без параметров. */
export const fetchStockByDepartmentReport = () =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(inventoryStockByDepartmentFetch());

      // Ответ приходит в конверте {report: [...]} — разворачиваем явно:
      // apiFetch<T> приводит тип без проверки, забытый разворот даст пустой экран.
      const { report } = await apiFetch<{ report?: InventoryStockByDepartmentRow[] }>(
        inventoryUrl(INVENTORY_REPORT_STOCK_BY_DEPARTMENT_PATH),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(getState()),
        },
      );

      dispatch(inventoryStockByDepartmentFetched(Array.isArray(report) ? report : []));
    } catch (e: unknown) {
      dispatch(inventoryStockByDepartmentFetchError(errorMessage(e)));
      throw e;
    }
  };

export interface FetchMovementsReportParams {
  warehouseId?: string;
  page?: number;
}

/** Журнал движений за период; фильтры берутся из слайса, параметры их переопределяют. */
export const fetchMovementsReport = (params: FetchMovementsReportParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(inventoryMovementsFetch());

      const state = getState();
      const current = reportsState(state);
      const warehouseId = params.warehouseId ?? current.movements.warehouseId;
      const page = params.page ?? current.movements.page ?? DEFAULT_PAGE;

      const query = new URLSearchParams({
        page: String(page),
        page_size: String(DEFAULT_PAGE_SIZE),
      });
      appendPeriod(query, current.filters);
      if (warehouseId !== '') {
        query.set('warehouse_id', warehouseId);
      }

      // Конверт {movements, period, pagination}: period — фактический период отчёта,
      // он может отличаться от запрошенного (последние 30 дней / развёрнутый диапазон).
      const { movements, period, pagination } = await apiFetch<{
        movements?: InventoryMovement[];
        period?: InventoryReportPeriod;
        pagination?: InventoryPagination;
      }>(inventoryUrl(INVENTORY_REPORT_MOVEMENTS_PATH, query), {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(state),
      });

      dispatch(
        inventoryMovementsFetched({
          rows: Array.isArray(movements) ? movements : [],
          period: period ?? null,
          pagination: pagination ?? null,
          warehouseId,
          page,
        }),
      );
    } catch (e: unknown) {
      dispatch(inventoryMovementsFetchError(errorMessage(e)));
      throw e;
    }
  };

export interface FetchConsumptionReportParams {
  /** Включает разрез по устройствам (`by_device=1`). */
  byDevice?: boolean;
}

/** Расход материалов за период; пагинации у отчёта нет. */
export const fetchConsumptionReport = (params: FetchConsumptionReportParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(inventoryConsumptionFetch());

      const state = getState();
      const query = new URLSearchParams();
      appendPeriod(query, reportsState(state).filters);
      if (params.byDevice) {
        query.set('by_device', '1');
      }

      // Конверт {report, period} — разворачиваем оба ключа.
      const { report, period } = await apiFetch<{
        report?: InventoryConsumptionReportRow[];
        period?: InventoryReportPeriod;
      }>(inventoryUrl(INVENTORY_REPORT_CONSUMPTION_PATH, query), {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(state),
      });

      dispatch(
        inventoryConsumptionFetched({
          rows: Array.isArray(report) ? report : [],
          period: period ?? null,
        }),
      );
    } catch (e: unknown) {
      dispatch(inventoryConsumptionFetchError(errorMessage(e)));
      throw e;
    }
  };
