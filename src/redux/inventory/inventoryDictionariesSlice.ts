import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { DEFAULT_PAGE } from '@/config';
import type {
  InventoryDictionariesState,
  InventoryDictionaryKey,
  InventoryPagination,
} from '@/types/features/inventory';

function createDictionaryState<T>() {
  return {
    items: [] as T[],
    pagination: null as InventoryPagination | null,
    search: '',
    page: DEFAULT_PAGE,
    loading: false,
    error: null as string | null,
  };
}

const initialState: InventoryDictionariesState = {
  categories: createDictionaryState(),
  nomenclature: createDictionaryState(),
  rooms: createDictionaryState(),
  warehouses: createDictionaryState(),
  basisTypes: createDictionaryState(),
};

const inventoryDictionariesSlice = createSlice({
  name: 'inventoryDictionaries',
  initialState,
  reducers: {
    inventoryDictionaryFetch: (state, action: PayloadAction<InventoryDictionaryKey>) => {
      const entry = state[action.payload];
      entry.loading = true;
      entry.error = null;
    },
    inventoryDictionaryFetched: (
      state,
      action: PayloadAction<{
        dictionary: InventoryDictionaryKey;
        items: unknown[];
        pagination: InventoryPagination | null;
        search: string;
        page: number;
      }>,
    ) => {
      const { dictionary, items, pagination, search, page } = action.payload;
      const entry = state[dictionary];
      entry.loading = false;
      entry.pagination = pagination;
      entry.search = search;
      entry.page = page;
      // Гетерогенное состояние: элементы типизируются ключом справочника в thunk-е.
      (entry as { items: unknown[] }).items = items;
    },
    inventoryDictionaryFetchError: (
      state,
      action: PayloadAction<{ dictionary: InventoryDictionaryKey; error: string }>,
    ) => {
      const entry = state[action.payload.dictionary];
      entry.loading = false;
      entry.error = action.payload.error;
    },
    setInventoryDictionaryQuery: (
      state,
      action: PayloadAction<{
        dictionary: InventoryDictionaryKey;
        search?: string;
        page?: number;
      }>,
    ) => {
      const entry = state[action.payload.dictionary];
      if (action.payload.search !== undefined) {
        entry.search = action.payload.search;
      }
      if (action.payload.page !== undefined) {
        entry.page = action.payload.page;
      }
    },
  },
});

export const {
  inventoryDictionaryFetch,
  inventoryDictionaryFetched,
  inventoryDictionaryFetchError,
  setInventoryDictionaryQuery,
} = inventoryDictionariesSlice.actions;

export default inventoryDictionariesSlice.reducer;
