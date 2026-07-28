import { toast } from '@/components/Toast';
import { DEFAULT_PAGE } from '@/config';
import {
  INVENTORY_IMPORT_PATH,
  inventoryErrorMessage,
  inventoryImportApplyPath,
  inventoryImportBatchPath,
  inventoryImportRowPath,
  inventoryUrl,
} from '@/features/Inventory/inventoryApi';
import { apiFetch } from '@/lib/api';
import type { RootState } from '@/redux/store';
import type {
  InventoryDocument,
  InventoryImportBatch,
  InventoryImportBatchViewResponse,
  InventoryImportRow,
  InventoryImportRowRemapInput,
  InventoryImportRowStatusValue,
  InventoryImportUploadInput,
} from '@/types/features/inventory';
import type { AppDispatch } from '../store';
import {
  inventoryImportApplied,
  inventoryImportFetch,
  inventoryImportFetched,
  inventoryImportFetchError,
  inventoryImportRowRemapped,
  inventoryImportSubmittingStart,
  inventoryImportSubmittingStop,
  type InventoryImportRootState,
} from './inventoryImportSlice';

/** Строк в файле много; API позволяет до 100 на страницу — берём максимум, чтобы меньше листать. */
const ROWS_PAGE_SIZE = 100;

function authHeaders(state: RootState): HeadersInit {
  return { Authorization: `Bearer ${state.auth.accessToken}` };
}

function importState(state: RootState) {
  return (state as InventoryImportRootState).inventoryImport;
}

/** Показывает человеческую ошибку по коду SpaApiError и пробрасывает её дальше. */
function toastInventoryError(e: unknown): never {
  toast.error(inventoryErrorMessage(e));
  throw e;
}

export interface FetchInventoryImportBatchParams {
  statusFilter?: InventoryImportRowStatusValue | '';
  page?: number;
  /** Открыть конкретный батч (из реестра прошлых загрузок), а не текущий из стейта. */
  batchId?: number;
}

/** Батч со строками. Ответ `{batch, rows, pagination}` — все три ключа на верхнем уровне. */
export const fetchInventoryImportBatch = (params: FetchInventoryImportBatchParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const state = getState();
    const current = importState(state);
    const batchId = params.batchId ?? current.batch?.id;
    if (batchId === undefined) {
      return;
    }

    try {
      dispatch(inventoryImportFetch());

      const statusFilter = params.statusFilter ?? current.statusFilter;
      const page = params.page ?? current.page ?? DEFAULT_PAGE;

      const query = new URLSearchParams({
        page: String(page),
        page_size: String(ROWS_PAGE_SIZE),
      });
      if (statusFilter !== '') {
        query.set('status', statusFilter);
      }

      const { batch, rows, pagination } = await apiFetch<InventoryImportBatchViewResponse>(
        inventoryUrl(inventoryImportBatchPath(batchId), query),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(state),
        },
      );

      dispatch(
        inventoryImportFetched({
          batch,
          rows: Array.isArray(rows) ? rows : [],
          pagination: pagination ?? null,
          statusFilter,
          page,
        }),
      );
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(inventoryImportFetchError(message));
      throw e;
    }
  };

/**
 * Загрузка файла выгрузки 1С (multipart, поля `file`, `format`, `warehouse_id`, `auto_category_id`).
 * `Content-Type` не ставим вручную — браузер сам подставит boundary, иначе multipart не разберётся.
 * Ответ `201` в конверте `{batch}` — разворачиваем: apiFetch приводит тип без проверки,
 * забытый разворот TypeScript не поймает и экран останется пустым.
 */
export const uploadInventoryImport = (input: InventoryImportUploadInput) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const formData = new FormData();
    formData.append('file', input.file);
    formData.append('format', input.format);
    formData.append('warehouse_id', String(input.warehouse_id));
    if (input.auto_category_id !== undefined && input.auto_category_id !== null) {
      formData.append('auto_category_id', String(input.auto_category_id));
    }

    dispatch(inventoryImportSubmittingStart());
    try {
      const { batch } = await apiFetch<{ batch: InventoryImportBatch }>(
        inventoryUrl(INVENTORY_IMPORT_PATH),
        {
          method: 'POST',
          credentials: 'include',
          headers: authHeaders(getState()),
          body: formData,
          isCustomErrorHandler: true,
        },
      );

      toast.success('Файл разобран');

      // Ответ загрузки отдаёт только батч без строк — дочитываем их отдельным запросом.
      dispatch(
        inventoryImportFetched({
          batch,
          rows: [],
          pagination: null,
          statusFilter: '',
          page: DEFAULT_PAGE,
        }),
      );
      await dispatch(fetchInventoryImportBatch());
    } catch (e: unknown) {
      toastInventoryError(e);
    } finally {
      dispatch(inventoryImportSubmittingStop());
    }
  };

/**
 * Ручной маппинг проблемной строки. Ответ `{row, batch}` — счётчики батча пересчитаны,
 * поэтому кладём в стейт и строку, и батч.
 */
export const remapInventoryImportRow = (rowId: number, input: InventoryImportRowRemapInput) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const batchId = importState(getState()).batch?.id;
    if (batchId === undefined) {
      return;
    }

    try {
      const { row, batch } = await apiFetch<{
        row: InventoryImportRow;
        batch: InventoryImportBatch;
      }>(inventoryUrl(inventoryImportRowPath(batchId, rowId)), {
        method: 'PATCH',
        credentials: 'include',
        headers: { ...authHeaders(getState()), 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
        isCustomErrorHandler: true,
      });

      dispatch(inventoryImportRowRemapped({ row, batch }));
    } catch (e: unknown) {
      toastInventoryError(e);
    }
  };

/**
 * Сборка черновика `initial_balance` из строк со статусом `ready`.
 * Повторный apply создаёт НОВЫЙ черновик из доматченных строк, а не дописывает прежний —
 * поэтому документ добавляем в список `appliedDocuments`.
 * После apply перечитываем строки: применённые переходят в статус `applied`.
 */
export const applyInventoryImportBatch = () =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const batchId = importState(getState()).batch?.id;
    if (batchId === undefined) {
      return;
    }

    dispatch(inventoryImportSubmittingStart());
    try {
      const { document, batch } = await apiFetch<{
        document: InventoryDocument;
        batch: InventoryImportBatch;
      }>(inventoryUrl(inventoryImportApplyPath(batchId)), {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(getState()),
        isCustomErrorHandler: true,
      });

      dispatch(inventoryImportApplied({ document, batch }));
      // Номер черновика временный (ЧЕРН-…) — человеку его показывать не надо.
      toast.success('Черновик ввода остатков создан', {
        description: 'Настоящий номер будет присвоен при проведении.',
      });
      await dispatch(fetchInventoryImportBatch());
    } catch (e: unknown) {
      toastInventoryError(e);
    } finally {
      dispatch(inventoryImportSubmittingStop());
    }
  };
