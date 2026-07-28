import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { DEFAULT_PAGE } from '@/config';
import type { RootState } from '@/redux/store';
import type {
  InventoryPagination,
  InventoryReconciliation,
  InventoryReconciliationLine,
  InventoryReconciliationLineFilters,
  InventoryReconciliationState,
  InventoryReconciliationSummary,
} from '@/types/features/inventory';

const initialLineFilters: InventoryReconciliationLineFilters = {
  comparisonStatus: '',
  resolutionStatus: '',
};

const initialCurrent: InventoryReconciliationState['current'] = {
  reconciliation: null,
  summary: null,
  lines: [],
  pagination: null,
  filters: initialLineFilters,
  page: DEFAULT_PAGE,
  loading: false,
  error: null,
  savingLineIds: [],
};

const initialState: InventoryReconciliationState = {
  items: [],
  pagination: null,
  page: DEFAULT_PAGE,
  loading: false,
  error: null,
  submitting: false,
  current: initialCurrent,
};

const inventoryReconciliationSlice = createSlice({
  name: 'inventoryReconciliation',
  initialState,
  reducers: {
    // Список сверок (`GET /reconciliations`)
    inventoryReconciliationsFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    inventoryReconciliationsFetched: (
      state,
      action: PayloadAction<{
        items: InventoryReconciliation[];
        pagination: InventoryPagination | null;
        page: number;
      }>,
    ) => {
      state.loading = false;
      state.items = action.payload.items;
      state.pagination = action.payload.pagination;
      state.page = action.payload.page;
    },
    inventoryReconciliationsFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },

    // Запуск сверки (`POST /reconciliations`) — блокирует форму создания
    inventoryReconciliationSubmitStart: (state) => {
      state.submitting = true;
    },
    inventoryReconciliationSubmitStop: (state) => {
      state.submitting = false;
    },

    // Открытая сверка со строками (`GET /reconciliations/{id}`)
    inventoryReconciliationCurrentFetch: (state) => {
      state.current.loading = true;
      state.current.error = null;
    },
    inventoryReconciliationCurrentFetched: (
      state,
      action: PayloadAction<{
        reconciliation: InventoryReconciliation;
        summary: InventoryReconciliationSummary;
        lines: InventoryReconciliationLine[];
        pagination: InventoryPagination | null;
        filters: InventoryReconciliationLineFilters;
        page: number;
      }>,
    ) => {
      state.current.loading = false;
      state.current.reconciliation = action.payload.reconciliation;
      state.current.summary = action.payload.summary;
      state.current.lines = action.payload.lines;
      state.current.pagination = action.payload.pagination;
      state.current.filters = action.payload.filters;
      state.current.page = action.payload.page;
    },
    inventoryReconciliationCurrentFetchError: (state, action: PayloadAction<string>) => {
      state.current.loading = false;
      state.current.error = action.payload;
    },
    clearInventoryReconciliationCurrent: (state) => {
      state.current = { ...initialCurrent, filters: { ...initialLineFilters }, savingLineIds: [] };
    },

    // Решение по строке (`PATCH /reconciliations/{id}/lines/{lineId}`):
    // id кладём в savingLineIds, чтобы заблокировать контролы только этой строки.
    inventoryReconciliationLineSavingStart: (state, action: PayloadAction<number>) => {
      if (!state.current.savingLineIds.includes(action.payload)) {
        state.current.savingLineIds.push(action.payload);
      }
    },
    inventoryReconciliationLineSavingStop: (state, action: PayloadAction<number>) => {
      state.current.savingLineIds = state.current.savingLineIds.filter(
        (id) => id !== action.payload,
      );
    },
    inventoryReconciliationLineUpdated: (
      state,
      action: PayloadAction<InventoryReconciliationLine>,
    ) => {
      state.current.lines = state.current.lines.map((line) =>
        line.id === action.payload.id ? action.payload : line,
      );
    },
  },
});

export const {
  inventoryReconciliationsFetch,
  inventoryReconciliationsFetched,
  inventoryReconciliationsFetchError,
  inventoryReconciliationSubmitStart,
  inventoryReconciliationSubmitStop,
  inventoryReconciliationCurrentFetch,
  inventoryReconciliationCurrentFetched,
  inventoryReconciliationCurrentFetchError,
  clearInventoryReconciliationCurrent,
  inventoryReconciliationLineSavingStart,
  inventoryReconciliationLineSavingStop,
  inventoryReconciliationLineUpdated,
} = inventoryReconciliationSlice.actions;

/**
 * Слайс регистрирует владелец в `store.ts`; до регистрации `RootState` его не содержит.
 * Селекторы фичи типизируются от этого расширенного типа, чтобы код собирался уже сейчас.
 */
export type InventoryReconciliationRootState = RootState & {
  inventoryReconciliation: InventoryReconciliationState;
};

export const selectInventoryReconciliation = (state: RootState): InventoryReconciliationState =>
  (state as InventoryReconciliationRootState).inventoryReconciliation;

export default inventoryReconciliationSlice.reducer;
