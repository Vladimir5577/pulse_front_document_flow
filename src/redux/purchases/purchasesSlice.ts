import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { DEFAULT_PURCHASE_PAGE_SIZE } from '@/features/Purchases/constants';
import type {
  PurchaseCategory,
  PurchaseDetail,
  PurchaseFilters,
  PurchaseListApiResponse,
  PurchaseMyAccess,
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
  detailRequestedId: null,
  saveLoading: false,
  saveError: null,
  actionLoading: false,
  categories: [],
  categoriesLoading: false,
  categoriesLoaded: false,
  categoriesError: null,
  access: null,
  accessLoading: false,
  accessLoaded: false,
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
    purchaseDetailFetch: (state, action: PayloadAction<number>) => {
      state.detailLoading = true;
      state.detailError = null;
      state.detailRequestedId = action.payload;
      // Карточку прошлой заявки держать нельзя: экран собирает из неё черновики
      // классификации и цен, пока новый ответ в пути.
      if (state.detail && state.detail.id !== action.payload) {
        state.detail = null;
      }
    },
    purchaseDetailFetched: (state, action: PayloadAction<PurchaseDetail>) => {
      // Строку списка обновляем всегда: решение по соседней заявке должно быть
      // видно в таблице, даже если её карточка сейчас не открыта.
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
      if (state.detailRequestedId !== null && state.detailRequestedId !== action.payload.id) {
        return;
      }
      state.detailLoading = false;
      state.detail = action.payload;
    },
    purchaseDetailFetchError: (state, action: PayloadAction<{ id: number; message: string }>) => {
      if (state.detailRequestedId !== null && state.detailRequestedId !== action.payload.id) {
        return;
      }
      state.detailLoading = false;
      state.detailError = action.payload.message;
    },
    purchaseDetailCleared: (state) => {
      state.detail = null;
      state.detailError = null;
      state.detailLoading = false;
      state.detailRequestedId = null;
    },
    purchaseSave: (state) => {
      state.saveLoading = true;
      state.saveError = null;
    },
    purchaseSaved: (state, action: PayloadAction<PurchaseDetail>) => {
      state.saveLoading = false;
      state.detail = action.payload;
      // Сохранённая заявка становится текущей: форма уходит на её страницу.
      state.detailRequestedId = action.payload.id;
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
    purchaseCategoriesFetch: (state) => {
      state.categoriesLoading = true;
      state.categoriesError = null;
    },
    purchaseCategoriesFetched: (state, action: PayloadAction<PurchaseCategory[]>) => {
      state.categoriesLoading = false;
      state.categoriesLoaded = true;
      state.categories = action.payload;
    },
    purchaseCategoriesFetchError: (state, action: PayloadAction<string>) => {
      state.categoriesLoading = false;
      state.categoriesError = action.payload;
    },
    purchaseCategoryUpserted: (state, action: PayloadAction<PurchaseCategory>) => {
      const index = state.categories.findIndex((item) => item.id === action.payload.id);
      if (index === -1) {
        state.categories.push(action.payload);
      } else {
        state.categories[index] = action.payload;
      }
      state.categories.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
    },
    purchaseCategoryDeleted: (state, action: PayloadAction<number>) => {
      state.categories = state.categories.filter((item) => item.id !== action.payload);
    },
    purchaseAccessFetch: (state) => {
      state.accessLoading = true;
    },
    purchaseAccessFetched: (state, action: PayloadAction<PurchaseMyAccess>) => {
      state.accessLoading = false;
      state.accessLoaded = true;
      state.access = action.payload;
    },
    /** Ответ не пришёл — считаем, что полномочий нет: экраны покажут «недостаточно прав»,
     *  а не будут вечно крутить спиннер. Текст ошибки уже показал apiFetch. */
    purchaseAccessFetchError: (state) => {
      state.accessLoading = false;
      state.accessLoaded = true;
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
  purchaseCategoriesFetch,
  purchaseCategoriesFetched,
  purchaseCategoriesFetchError,
  purchaseCategoryUpserted,
  purchaseCategoryDeleted,
  purchaseAccessFetch,
  purchaseAccessFetched,
  purchaseAccessFetchError,
} = purchasesSlice.actions;

export const purchasesReducer = purchasesSlice.reducer;
export default purchasesReducer;
