import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { DEFAULT_PAGE } from '@/config';
import type {
  InventoryGroupBy,
  InventoryPagination,
  InventoryStockRow,
  InventoryStockState,
} from '@/types/features/inventory';

const initialState: InventoryStockState = {
  rows: [],
  pagination: null,
  search: '',
  categoryId: '',
  warehouseId: '',
  // Детально: свёртка скрывает контур МОЛа и кабинет, а экран сделан именно ради них.
  groupBy: '',
  page: DEFAULT_PAGE,
  loading: false,
  error: null,
  my: {
    rows: [],
    loading: false,
    error: null,
  },
};

const inventoryStockSlice = createSlice({
  name: 'inventoryStock',
  initialState,
  reducers: {
    inventoryStockFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    inventoryStockFetched: (
      state,
      action: PayloadAction<{
        rows: InventoryStockRow[];
        pagination: InventoryPagination | null;
        search: string;
        categoryId: string;
        warehouseId: string;
        groupBy: InventoryGroupBy;
        page: number;
      }>,
    ) => {
      state.loading = false;
      state.rows = action.payload.rows;
      state.pagination = action.payload.pagination;
      state.search = action.payload.search;
      state.categoryId = action.payload.categoryId;
      state.warehouseId = action.payload.warehouseId;
      state.groupBy = action.payload.groupBy;
      state.page = action.payload.page;
    },
    inventoryStockFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    setInventoryStockQuery: (
      state,
      action: PayloadAction<{
        search?: string;
        categoryId?: string;
        warehouseId?: string;
        groupBy?: InventoryGroupBy;
        page?: number;
      }>,
    ) => {
      if (action.payload.search !== undefined) {
        state.search = action.payload.search;
      }
      if (action.payload.categoryId !== undefined) {
        state.categoryId = action.payload.categoryId;
      }
      if (action.payload.warehouseId !== undefined) {
        state.warehouseId = action.payload.warehouseId;
      }
      if (action.payload.groupBy !== undefined) {
        state.groupBy = action.payload.groupBy;
      }
      if (action.payload.page !== undefined) {
        state.page = action.payload.page;
      }
    },

    // «Моё имущество» (`GET /stock/my`)
    inventoryMyStockFetch: (state) => {
      state.my.loading = true;
      state.my.error = null;
    },
    inventoryMyStockFetched: (state, action: PayloadAction<InventoryStockRow[]>) => {
      state.my.loading = false;
      state.my.rows = action.payload;
    },
    inventoryMyStockFetchError: (state, action: PayloadAction<string>) => {
      state.my.loading = false;
      state.my.error = action.payload;
    },
  },
});

export const {
  inventoryStockFetch,
  inventoryStockFetched,
  inventoryStockFetchError,
  setInventoryStockQuery,
  inventoryMyStockFetch,
  inventoryMyStockFetched,
  inventoryMyStockFetchError,
} = inventoryStockSlice.actions;

export default inventoryStockSlice.reducer;
