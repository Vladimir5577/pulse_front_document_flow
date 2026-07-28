import { toast } from '@/components/Toast';
import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/config';
import {
  INVENTORY_RECONCILIATIONS_PATH,
  inventoryErrorMessage,
  inventoryReconciliationLinePath,
  inventoryReconciliationPath,
  inventoryUrl,
} from '@/features/Inventory/inventoryApi';
import { apiFetch } from '@/lib/api';
import type { RootState } from '@/redux/store';
import type {
  InventoryPagination,
  InventoryReconciliation,
  InventoryReconciliationCreateInput,
  InventoryReconciliationLine,
  InventoryReconciliationLineFilters,
  InventoryReconciliationLineInput,
  InventoryReconciliationViewResponse,
} from '@/types/features/inventory';
import type { AppDispatch } from '../store';
import {
  inventoryReconciliationCurrentFetch,
  inventoryReconciliationCurrentFetched,
  inventoryReconciliationCurrentFetchError,
  inventoryReconciliationLineSavingStart,
  inventoryReconciliationLineSavingStop,
  inventoryReconciliationLineUpdated,
  inventoryReconciliationsFetch,
  inventoryReconciliationsFetched,
  inventoryReconciliationsFetchError,
  inventoryReconciliationSubmitStart,
  inventoryReconciliationSubmitStop,
  type InventoryReconciliationRootState,
} from './inventoryReconciliationSlice';

/** Размер страницы строк сверки — по контракту по умолчанию 50. */
const LINES_PAGE_SIZE = 50;

export interface FetchInventoryReconciliationsParams {
  page?: number;
}

export interface FetchInventoryReconciliationParams {
  filters?: Partial<InventoryReconciliationLineFilters>;
  page?: number;
}

interface InventoryReconciliationsListResponse {
  reconciliations?: InventoryReconciliation[];
  pagination?: InventoryPagination;
}

function authHeaders(state: RootState): HeadersInit {
  return { Authorization: `Bearer ${state.auth.accessToken}` };
}

function reconciliationState(state: RootState) {
  return (state as InventoryReconciliationRootState).inventoryReconciliation;
}

/** Показывает человеческую ошибку по коду SpaApiError и пробрасывает её дальше. */
function toastInventoryError(e: unknown): never {
  toast.error(inventoryErrorMessage(e));
  throw e;
}

export const fetchInventoryReconciliations = (params: FetchInventoryReconciliationsParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(inventoryReconciliationsFetch());

      const state = getState();
      const page = params.page ?? reconciliationState(state).page ?? DEFAULT_PAGE;

      const query = new URLSearchParams({
        page: String(page),
        page_size: String(DEFAULT_PAGE_SIZE),
      });

      const responseData = await apiFetch<InventoryReconciliationsListResponse>(
        inventoryUrl(INVENTORY_RECONCILIATIONS_PATH, query),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(state),
        },
      );

      dispatch(
        inventoryReconciliationsFetched({
          items: Array.isArray(responseData.reconciliations)
            ? responseData.reconciliations
            : [],
          pagination: responseData.pagination ?? null,
          page,
        }),
      );
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(inventoryReconciliationsFetchError(message));
      throw e;
    }
  };

/**
 * Запуск сверки: multipart/form-data, поля `file`, `as_of_date`, `warehouse_id`.
 * `Content-Type` вручную НЕ ставим — браузер сам добавит boundary.
 * Возвращает созданную сверку, чтобы экран мог сразу её открыть.
 */
export const createInventoryReconciliation = (input: InventoryReconciliationCreateInput) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<InventoryReconciliation> => {
    const formData = new FormData();
    formData.append('file', input.file);
    formData.append('as_of_date', input.as_of_date);
    formData.append('warehouse_id', String(input.warehouse_id));

    dispatch(inventoryReconciliationSubmitStart());
    try {
      // Ответ в конверте {reconciliation: {...}} — разворот обязателен:
      // apiFetch<T> приводит тип без проверки, забытый разворот виден только пустым экраном.
      const { reconciliation } = await apiFetch<{ reconciliation: InventoryReconciliation }>(
        inventoryUrl(INVENTORY_RECONCILIATIONS_PATH),
        {
          method: 'POST',
          credentials: 'include',
          headers: authHeaders(getState()),
          body: formData,
          isCustomErrorHandler: true,
        },
      );

      toast.success('Сверка запущена');
      await dispatch(fetchInventoryReconciliations());

      return reconciliation;
    } catch (e: unknown) {
      return toastInventoryError(e);
    } finally {
      dispatch(inventoryReconciliationSubmitStop());
    }
  };

/** Сверка со строками и сводкой; ответ — четыре ключа верхнего уровня, не конверт. */
export const fetchInventoryReconciliation = (
  id: number,
  params: FetchInventoryReconciliationParams = {},
) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(inventoryReconciliationCurrentFetch());

      const state = getState();
      const current = reconciliationState(state).current;
      const page = params.page ?? current.page ?? DEFAULT_PAGE;
      const filters: InventoryReconciliationLineFilters = {
        ...current.filters,
        ...params.filters,
      };

      const query = new URLSearchParams({
        page: String(page),
        page_size: String(LINES_PAGE_SIZE),
      });
      if (filters.comparisonStatus !== '') {
        query.set('comparison_status', filters.comparisonStatus);
      }
      if (filters.resolutionStatus !== '') {
        query.set('resolution_status', filters.resolutionStatus);
      }

      const { reconciliation, summary, lines, pagination } =
        await apiFetch<InventoryReconciliationViewResponse>(
          inventoryUrl(inventoryReconciliationPath(id), query),
          {
            method: 'GET',
            credentials: 'include',
            headers: authHeaders(state),
          },
        );

      dispatch(
        inventoryReconciliationCurrentFetched({
          reconciliation,
          summary,
          lines: Array.isArray(lines) ? lines : [],
          pagination: pagination ?? null,
          filters,
          page,
        }),
      );
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(inventoryReconciliationCurrentFetchError(message));
      throw e;
    }
  };

/**
 * Решение по строке. Ответ `{line}` — обновляем только эту строку.
 * Первое решение переводит сверку draft → in_progress, поэтому после сохранения
 * перечитываем шапку — один раз, пока статус draft, а не после каждой строки.
 */
export const updateInventoryReconciliationLine = (
  id: number,
  lineId: number,
  input: InventoryReconciliationLineInput,
) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(inventoryReconciliationLineSavingStart(lineId));
    try {
      const { line } = await apiFetch<{ line: InventoryReconciliationLine }>(
        inventoryUrl(inventoryReconciliationLinePath(id, lineId)),
        {
          method: 'PATCH',
          credentials: 'include',
          headers: { ...authHeaders(getState()), 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
          isCustomErrorHandler: true,
        },
      );

      dispatch(inventoryReconciliationLineUpdated(line));

      if (reconciliationState(getState()).current.reconciliation?.status.value === 'draft') {
        await dispatch(fetchInventoryReconciliation(id));
      }
    } catch (e: unknown) {
      toastInventoryError(e);
    } finally {
      dispatch(inventoryReconciliationLineSavingStop(lineId));
    }
  };
