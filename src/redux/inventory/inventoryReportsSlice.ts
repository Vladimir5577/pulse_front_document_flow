import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { DEFAULT_PAGE } from '@/config';
import type { RootState } from '@/redux/store';
import type {
  InventoryConsumptionReportRow,
  InventoryMovement,
  InventoryPagination,
  InventoryReportFilters,
  InventoryReportPeriod,
  InventoryStockByDepartmentRow,
} from '@/types/features/inventory';

/** Общий блок одного отчёта: строки, фактический период из ОТВЕТА, пагинация. */
export interface InventoryReportBlock<TRow> {
  rows: TRow[];
  /**
   * Период приходит в ответе: без дат сервер берёт последние 30 дней, а перевёрнутый
   * диапазон разворачивает. Шапку отчёта рисуем ТОЛЬКО по этому значению,
   * иначе она разойдётся с данными.
   */
  period: InventoryReportPeriod | null;
  pagination: InventoryPagination | null;
  loading: boolean;
  error: string | null;
}

/** У движений есть свои фильтр склада и страница — держим рядом с данными блока. */
export interface InventoryMovementsReportBlock extends InventoryReportBlock<InventoryMovement> {
  warehouseId: string;
  page: number;
}

export interface InventoryReportsState {
  /** Общий период для вкладок «Движения» и «Расход материалов». */
  filters: InventoryReportFilters;
  stockByDepartment: InventoryReportBlock<InventoryStockByDepartmentRow>;
  movements: InventoryMovementsReportBlock;
  consumption: InventoryReportBlock<InventoryConsumptionReportRow>;
}

function emptyReportBlock<TRow>(): InventoryReportBlock<TRow> {
  return { rows: [], period: null, pagination: null, loading: false, error: null };
}

const initialState: InventoryReportsState = {
  filters: { from: '', to: '' },
  stockByDepartment: emptyReportBlock<InventoryStockByDepartmentRow>(),
  movements: {
    ...emptyReportBlock<InventoryMovement>(),
    warehouseId: '',
    page: DEFAULT_PAGE,
  },
  consumption: emptyReportBlock<InventoryConsumptionReportRow>(),
};

const inventoryReportsSlice = createSlice({
  name: 'inventoryReports',
  initialState,
  reducers: {
    setInventoryReportsFilters: (
      state,
      action: PayloadAction<Partial<InventoryReportFilters>>,
    ) => {
      state.filters = { ...state.filters, ...action.payload };
    },

    // Остатки по подразделениям (без периода и пагинации)
    inventoryStockByDepartmentFetch: (state) => {
      state.stockByDepartment.loading = true;
      state.stockByDepartment.error = null;
    },
    inventoryStockByDepartmentFetched: (
      state,
      action: PayloadAction<InventoryStockByDepartmentRow[]>,
    ) => {
      state.stockByDepartment.loading = false;
      state.stockByDepartment.rows = action.payload;
    },
    inventoryStockByDepartmentFetchError: (state, action: PayloadAction<string>) => {
      state.stockByDepartment.loading = false;
      state.stockByDepartment.error = action.payload;
    },

    // Движения за период
    inventoryMovementsFetch: (state) => {
      state.movements.loading = true;
      state.movements.error = null;
    },
    inventoryMovementsFetched: (
      state,
      action: PayloadAction<{
        rows: InventoryMovement[];
        period: InventoryReportPeriod | null;
        pagination: InventoryPagination | null;
        warehouseId: string;
        page: number;
      }>,
    ) => {
      state.movements.loading = false;
      state.movements.rows = action.payload.rows;
      state.movements.period = action.payload.period;
      state.movements.pagination = action.payload.pagination;
      state.movements.warehouseId = action.payload.warehouseId;
      state.movements.page = action.payload.page;
    },
    inventoryMovementsFetchError: (state, action: PayloadAction<string>) => {
      state.movements.loading = false;
      state.movements.error = action.payload;
    },
    setInventoryMovementsQuery: (
      state,
      action: PayloadAction<{ warehouseId?: string; page?: number }>,
    ) => {
      if (action.payload.warehouseId !== undefined) {
        state.movements.warehouseId = action.payload.warehouseId;
      }
      if (action.payload.page !== undefined) {
        state.movements.page = action.payload.page;
      }
    },

    // Расход материалов за период (без пагинации)
    inventoryConsumptionFetch: (state) => {
      state.consumption.loading = true;
      state.consumption.error = null;
    },
    inventoryConsumptionFetched: (
      state,
      action: PayloadAction<{
        rows: InventoryConsumptionReportRow[];
        period: InventoryReportPeriod | null;
      }>,
    ) => {
      state.consumption.loading = false;
      state.consumption.rows = action.payload.rows;
      state.consumption.period = action.payload.period;
    },
    inventoryConsumptionFetchError: (state, action: PayloadAction<string>) => {
      state.consumption.loading = false;
      state.consumption.error = action.payload;
    },
  },
});

export const {
  setInventoryReportsFilters,
  inventoryStockByDepartmentFetch,
  inventoryStockByDepartmentFetched,
  inventoryStockByDepartmentFetchError,
  inventoryMovementsFetch,
  inventoryMovementsFetched,
  inventoryMovementsFetchError,
  setInventoryMovementsQuery,
  inventoryConsumptionFetch,
  inventoryConsumptionFetched,
  inventoryConsumptionFetchError,
} = inventoryReportsSlice.actions;

/**
 * Слайс регистрирует владелец в `store.ts`; до регистрации `RootState` его не содержит.
 * Селекторы фичи типизируются от этого расширенного типа, чтобы код собирался уже сейчас.
 */
export type InventoryReportsRootState = RootState & {
  inventoryReports: InventoryReportsState;
};

export const selectInventoryReports = (state: RootState): InventoryReportsState =>
  (state as InventoryReportsRootState).inventoryReports;

export default inventoryReportsSlice.reducer;
