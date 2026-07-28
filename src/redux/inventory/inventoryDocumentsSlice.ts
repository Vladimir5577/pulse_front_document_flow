import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { DEFAULT_PAGE } from '@/config';
import type { RootState } from '@/redux/store';
import type {
  InventoryDocument,
  InventoryDocumentDetail,
  InventoryDocumentFilters,
  InventoryDocumentsState,
  InventoryPagination,
} from '@/types/features/inventory';

const initialFilters: InventoryDocumentFilters = {
  type: '',
  status: '',
  dateFrom: '',
  dateTo: '',
  search: '',
};

const initialState: InventoryDocumentsState = {
  items: [],
  pagination: null,
  filters: initialFilters,
  page: DEFAULT_PAGE,
  loading: false,
  error: null,
  current: {
    document: null,
    loading: false,
    error: null,
    posting: false,
  },
};

const inventoryDocumentsSlice = createSlice({
  name: 'inventoryDocuments',
  initialState,
  reducers: {
    inventoryDocumentsFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    inventoryDocumentsFetched: (
      state,
      action: PayloadAction<{
        items: InventoryDocument[];
        pagination: InventoryPagination | null;
        filters: InventoryDocumentFilters;
        page: number;
      }>,
    ) => {
      state.loading = false;
      state.items = action.payload.items;
      state.pagination = action.payload.pagination;
      state.filters = action.payload.filters;
      state.page = action.payload.page;
    },
    inventoryDocumentsFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    setInventoryDocumentsQuery: (
      state,
      action: PayloadAction<{
        filters?: Partial<InventoryDocumentFilters>;
        page?: number;
      }>,
    ) => {
      if (action.payload.filters) {
        state.filters = { ...state.filters, ...action.payload.filters };
      }
      if (action.payload.page !== undefined) {
        state.page = action.payload.page;
      }
    },

    // Карточка документа (`GET /documents/{id}`)
    inventoryDocumentCurrentFetch: (state) => {
      state.current.loading = true;
      state.current.error = null;
    },
    inventoryDocumentCurrentFetched: (
      state,
      action: PayloadAction<InventoryDocumentDetail>,
    ) => {
      state.current.loading = false;
      state.current.document = action.payload;
    },
    inventoryDocumentCurrentFetchError: (state, action: PayloadAction<string>) => {
      state.current.loading = false;
      state.current.error = action.payload;
    },
    clearInventoryDocumentCurrent: (state) => {
      state.current = { document: null, loading: false, error: null, posting: false };
    },

    // Проведение / сторнирование — блокирует кнопки карточки
    inventoryDocumentPostingStart: (state) => {
      state.current.posting = true;
    },
    inventoryDocumentPostingStop: (state) => {
      state.current.posting = false;
    },
  },
});

export const {
  inventoryDocumentsFetch,
  inventoryDocumentsFetched,
  inventoryDocumentsFetchError,
  setInventoryDocumentsQuery,
  inventoryDocumentCurrentFetch,
  inventoryDocumentCurrentFetched,
  inventoryDocumentCurrentFetchError,
  clearInventoryDocumentCurrent,
  inventoryDocumentPostingStart,
  inventoryDocumentPostingStop,
} = inventoryDocumentsSlice.actions;

/**
 * Слайс регистрирует владелец в `store.ts`; до регистрации `RootState` его не содержит.
 * Селекторы фичи типизируются от этого расширенного типа, чтобы код собирался уже сейчас.
 */
export type InventoryDocumentsRootState = RootState & {
  inventoryDocuments: InventoryDocumentsState;
};

export const selectInventoryDocuments = (state: RootState): InventoryDocumentsState =>
  (state as InventoryDocumentsRootState).inventoryDocuments;

export default inventoryDocumentsSlice.reducer;
