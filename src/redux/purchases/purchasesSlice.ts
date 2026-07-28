import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { DEFAULT_PURCHASE_PAGE_SIZE } from '@/features/Purchases/constants';
import type {
  PurchaseDetail,
  PurchaseFilters,
  PurchaseListApiResponse,
  PurchasesState,
} from '@/types/features/purchases';

const DEFAULT_FILTERS: PurchaseFilters = {
  search: '',
  status: '',
  statuses: [],
  minAmount: null,
  asApprover: false,
};

const initialState: PurchasesState = {
  items: [],
  page: 1,
  pageSize: DEFAULT_PURCHASE_PAGE_SIZE,
  total: 0,
  filters: DEFAULT_FILTERS,
  loading: false,
  error: null,
  detail: null,
  detailLoading: false,
  detailError: null,
  saveLoading: false,
  saveError: null,
  actionLoading: false,
};

const purchasesSlice = createSlice({
  name: 'purchases',
  initialState,
  reducers: {
    purchaseListFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    purchaseListFetched: (state, action: PayloadAction<PurchaseListApiResponse>) => {
      state.loading = false;
      state.items = action.payload.items;
      state.page = action.payload.pagination.current_page;
      state.pageSize = action.payload.pagination.items_per_page;
      state.total = action.payload.pagination.total_items;
    },
    purchaseListFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    purchaseFiltersChanged: (state, action: PayloadAction<Partial<PurchaseFilters>>) => {
      state.filters = { ...state.filters, ...action.payload };
      state.page = 1;
    },
    purchaseFiltersReset: (state) => {
      state.filters = DEFAULT_FILTERS;
      state.page = 1;
    },
    purchaseDetailFetch: (state) => {
      state.detailLoading = true;
      state.detailError = null;
    },
    purchaseDetailFetched: (state, action: PayloadAction<PurchaseDetail>) => {
      state.detailLoading = false;
      state.detail = action.payload;
      state.items = state.items.map((item) =>
        item.id === action.payload.id
          ? {
            ...item,
            title: action.payload.title,
            status: action.payload.status,
            priority: action.payload.priority,
            executor: action.payload.executor,
            totalAmount: action.payload.totalAmount,
            itemsCount: action.payload.itemsCount,
            dueDate: action.payload.dueDate,
          }
          : item,
      );
    },
    purchaseDetailFetchError: (state, action: PayloadAction<string>) => {
      state.detailLoading = false;
      state.detailError = action.payload;
    },
    purchaseDetailCleared: (state) => {
      state.detail = null;
      state.detailError = null;
    },
    purchaseSave: (state) => {
      state.saveLoading = true;
      state.saveError = null;
    },
    purchaseSaved: (state, action: PayloadAction<PurchaseDetail>) => {
      state.saveLoading = false;
      state.detail = action.payload;
    },
    purchaseSaveError: (state, action: PayloadAction<string>) => {
      state.saveLoading = false;
      state.saveError = action.payload;
    },
    purchaseAction: (state) => {
      state.actionLoading = true;
    },
    purchaseActionDone: (state) => {
      state.actionLoading = false;
    },
    purchaseDeleted: (state, action: PayloadAction<number>) => {
      state.items = state.items.filter((item) => item.id !== action.payload);
      if (state.detail?.id === action.payload) {
        state.detail = null;
      }
    },
  },
});

export const {
  purchaseListFetch,
  purchaseListFetched,
  purchaseListFetchError,
  purchaseFiltersChanged,
  purchaseFiltersReset,
  purchaseDetailFetch,
  purchaseDetailFetched,
  purchaseDetailFetchError,
  purchaseDetailCleared,
  purchaseSave,
  purchaseSaved,
  purchaseSaveError,
  purchaseAction,
  purchaseActionDone,
  purchaseDeleted,
} = purchasesSlice.actions;

export const { actions: purchasesActions, reducer: purchasesReducer } = purchasesSlice;
export default purchasesReducer;
