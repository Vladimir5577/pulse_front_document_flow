import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { DEFAULT_PAGE } from '@/config';
import type { RootState } from '@/redux/store';
import type {
  InventoryDocument,
  InventoryImportBatch,
  InventoryImportRow,
  InventoryImportRowStatusValue,
  InventoryImportState,
  InventoryPagination,
} from '@/types/features/inventory';

const initialState: InventoryImportState = {
  batch: null,
  rows: [],
  pagination: null,
  statusFilter: '',
  page: DEFAULT_PAGE,
  loading: false,
  error: null,
  submitting: false,
  appliedDocuments: [],
};

const inventoryImportSlice = createSlice({
  name: 'inventoryImport',
  initialState,
  reducers: {
    // Чтение батча со строками (`GET /import/{batchId}`)
    inventoryImportFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    inventoryImportFetched: (
      state,
      action: PayloadAction<{
        batch: InventoryImportBatch;
        rows: InventoryImportRow[];
        pagination: InventoryPagination | null;
        statusFilter: InventoryImportRowStatusValue | '';
        page: number;
      }>,
    ) => {
      state.loading = false;
      state.batch = action.payload.batch;
      state.rows = action.payload.rows;
      state.pagination = action.payload.pagination;
      state.statusFilter = action.payload.statusFilter;
      state.page = action.payload.page;
    },
    inventoryImportFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    setInventoryImportQuery: (
      state,
      action: PayloadAction<{
        statusFilter?: InventoryImportRowStatusValue | '';
        page?: number;
      }>,
    ) => {
      if (action.payload.statusFilter !== undefined) {
        state.statusFilter = action.payload.statusFilter;
      }
      if (action.payload.page !== undefined) {
        state.page = action.payload.page;
      }
    },

    // Загрузка файла / apply — блокирует кнопки мастера
    inventoryImportSubmittingStart: (state) => {
      state.submitting = true;
    },
    inventoryImportSubmittingStop: (state) => {
      state.submitting = false;
    },

    // Ручной маппинг строки: бэкенд пересчитывает счётчики, поэтому батч обновляем вместе со строкой.
    inventoryImportRowRemapped: (
      state,
      action: PayloadAction<{ row: InventoryImportRow; batch: InventoryImportBatch }>,
    ) => {
      state.batch = action.payload.batch;
      const index = state.rows.findIndex((row) => row.id === action.payload.row.id);
      if (index >= 0) {
        state.rows[index] = action.payload.row;
      }
    },

    // Повторный apply создаёт НОВЫЙ черновик из доматченных строк, а не дописывает прежний
    // (тот мог быть уже проведён) — поэтому накапливаем список, а не одну ссылку.
    inventoryImportApplied: (
      state,
      action: PayloadAction<{ document: InventoryDocument; batch: InventoryImportBatch }>,
    ) => {
      state.batch = action.payload.batch;
      state.appliedDocuments.push(action.payload.document);
    },

    // «Загрузить другой файл» — экран работает с одним батчем за раз.
    resetInventoryImport: () => initialState,
  },
});

export const {
  inventoryImportFetch,
  inventoryImportFetched,
  inventoryImportFetchError,
  setInventoryImportQuery,
  inventoryImportSubmittingStart,
  inventoryImportSubmittingStop,
  inventoryImportRowRemapped,
  inventoryImportApplied,
  resetInventoryImport,
} = inventoryImportSlice.actions;

/**
 * Слайс регистрирует владелец в `store.ts`; до регистрации `RootState` его не содержит.
 * Селекторы фичи типизируются от этого расширенного типа, чтобы код собирался уже сейчас.
 */
export type InventoryImportRootState = RootState & {
  inventoryImport: InventoryImportState;
};

export const selectInventoryImport = (state: RootState): InventoryImportState =>
  (state as InventoryImportRootState).inventoryImport;

export default inventoryImportSlice.reducer;
