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
  overdue: false,
  progress: '',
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
  categories: [],
  categoriesLoading: false,
  categoriesLoaded: false,
  categoriesError: null,
  access: null,
  accessLoading: false,
  accessLoaded: false,
  decisionCount: 0,
  decisionQueueActive: false,
  decisionQueue: [],
  decisionQueueLoading: false,
  decisionQueueLoaded: false,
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
            executor: action.payload.executor,
            totalAmount: action.payload.totalAmount,
            itemsCount: action.payload.itemsCount,
            allExcluded: action.payload.allExcluded,
            dueDate: action.payload.dueDate,
            currentStage: action.payload.currentStage,
            myApprovedTaskId: action.payload.myApprovedTaskId,
            stages: action.payload.stages.map(({ id, title, status, isActive, overdue }) => ({
              id,
              title,
              status,
              isActive,
              overdue,
            })),
          }
          : item,
      );
    },
    /**
     * Заявка изменилась из модалки решения: счёт, цвет, раскладка позиций.
     * Обновляем её в очереди, а открытую карточку — только если это она же:
     * в модалке листают чужие заявки, и карточка не должна на них переключаться.
     */
    purchaseDetailSynced: (state, action: PayloadAction<PurchaseDetail>) => {
      state.decisionQueue = state.decisionQueue.map((item) =>
        item.id === action.payload.id ? action.payload : item,
      );
      if (state.detail?.id === action.payload.id) {
        state.detail = action.payload;
      }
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
    purchaseDecisionCountFetched: (state, action: PayloadAction<number>) => {
      state.decisionCount = action.payload;
    },
    purchaseDecisionQueueActiveChanged: (state, action: PayloadAction<boolean>) => {
      state.decisionQueueActive = action.payload;
    },
    /** foreground — спиннер модалки. Фоновое обновление уже загруженной очереди его не включает. */
    purchaseDecisionQueueFetch: (state, action: PayloadAction<boolean>) => {
      if (!state.decisionQueueLoaded || action.payload) {
        state.decisionQueueLoading = true;
      }
    },
    purchaseDecisionQueueFetched: (state, action: PayloadAction<PurchaseDetail[]>) => {
      state.decisionQueueLoading = false;
      state.decisionQueueLoaded = true;
      state.decisionQueue = action.payload;
    },
    purchaseDecisionQueueFetchError: (state) => {
      state.decisionQueueLoading = false;
      state.decisionQueueLoaded = true;
    },
    purchaseDecisionRemoved: (state, action: PayloadAction<number>) => {
      state.decisionQueue = state.decisionQueue.filter((item) => item.id !== action.payload);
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
  purchaseDetailSynced,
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
  purchaseDecisionCountFetched,
  purchaseDecisionQueueActiveChanged,
  purchaseDecisionQueueFetch,
  purchaseDecisionQueueFetched,
  purchaseDecisionQueueFetchError,
  purchaseDecisionRemoved,
} = purchasesSlice.actions;

export const purchasesReducer = purchasesSlice.reducer;
export default purchasesReducer;
