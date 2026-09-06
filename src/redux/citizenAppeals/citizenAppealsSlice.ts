import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { DEFAULT_CITIZEN_APPEAL_PAGE_SIZE } from '@/features/CitizenAppeals/constants';
import type {
  CitizenAppealDetail,
  CitizenAppealFilters,
  CitizenAppealListApiResponse,
  CitizenAppealSort,
  CitizenAppealsState,
} from '@/types/features/citizenAppeals';

const DEFAULT_FILTERS: CitizenAppealFilters = {
  search: '',
  status: '',
  city: '',
  appealType: '',
  dateFrom: '',
  dateTo: '',
};

const DEFAULT_SORT: CitizenAppealSort = { field: 'id', order: 'desc' };

const initialState: CitizenAppealsState = {
  items: [],
  page: 1,
  pageSize: DEFAULT_CITIZEN_APPEAL_PAGE_SIZE,
  total: 0,
  newAppealsCount: 0,
  filters: DEFAULT_FILTERS,
  sort: DEFAULT_SORT,
  loading: false,
  error: null,
  listKey: null,
  selectedAppealId: null,
  detail: null,
  detailLoading: false,
  detailError: null,
  updateLoading: false,
  updateError: null,
};

const citizenAppealsSlice = createSlice({
  name: 'citizenAppeals',
  initialState,
  reducers: {
    citizenAppealListFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    citizenAppealListFetched: (state, action: PayloadAction<CitizenAppealListApiResponse>) => {
      state.loading = false;
      state.items = action.payload.items;
      state.page = action.payload.pagination.page;
      state.pageSize = action.payload.pagination.limit;
      state.total = action.payload.pagination.total;
      state.newAppealsCount = action.payload.newAppealsCount;
    },
    citizenAppealListFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    citizenAppealFiltersChanged: (state, action: PayloadAction<Partial<CitizenAppealFilters>>) => {
      state.filters = { ...state.filters, ...action.payload };
      state.page = 1;
    },
    citizenAppealFiltersReset: (state) => {
      state.filters = DEFAULT_FILTERS;
      state.sort = DEFAULT_SORT;
      state.page = 1;
    },
    citizenAppealSortChanged: (
      state,
      action: PayloadAction<CitizenAppealSort>,
    ) => {
      state.sort = action.payload;
      state.page = 1;
    },
    setSelectedCitizenAppeal: (state, action: PayloadAction<number | null>) => {
      const next = action.payload;
      state.selectedAppealId = next;
      // Drop stale detail synchronously on select, otherwise the panel paints the previous appeal.
      if (next == null) {
        state.detail = null;
        state.detailLoading = false;
        state.detailError = null;
        return;
      }
      if (state.detail?.id !== next) {
        state.detail = null;
        state.detailLoading = true;
        state.detailError = null;
      }
    },
    citizenAppealListKeySet: (state, action: PayloadAction<string>) => {
      state.listKey = action.payload;
    },
    citizenAppealDetailFetch: (state) => {
      state.detailLoading = true;
      state.detailError = null;
      state.detail = null;
    },
    citizenAppealDetailFetched: (state, action: PayloadAction<CitizenAppealDetail>) => {
      // Ignore late responses after the user already switched selection.
      if (state.selectedAppealId !== action.payload.id) return;
      state.detailLoading = false;
      state.detail = action.payload;
    },
    citizenAppealDetailFetchError: (state, action: PayloadAction<string>) => {
      state.detailLoading = false;
      state.detailError = action.payload;
    },
    resetCitizenAppealDetail: (state) => {
      state.detail = null;
      state.detailLoading = false;
      state.detailError = null;
    },
    citizenAppealUpdate: (state) => {
      state.updateLoading = true;
      state.updateError = null;
    },
    citizenAppealUpdated: (state, action: PayloadAction<CitizenAppealDetail>) => {
      state.updateLoading = false;
      const prevStatus =
        state.detail?.id === action.payload.id
          ? state.detail.status
          : state.items.find((item) => item.id === action.payload.id)?.status;
      const nextStatus = action.payload.status;
      if (prevStatus === 'new' && nextStatus !== 'new') {
        state.newAppealsCount = Math.max(0, state.newAppealsCount - 1);
      } else if (prevStatus && prevStatus !== 'new' && nextStatus === 'new') {
        state.newAppealsCount += 1;
      }
      // Строку списка и счётчик обновляем всегда, карточку — только если она
      // всё ещё выбрана (FE-28): иначе панель уходила в вечный спиннер.
      if (state.selectedAppealId === action.payload.id) {
        state.detail = action.payload;
      }
      state.items = state.items.map((item) =>
        item.id === action.payload.id
          ? {
            ...item,
            status: action.payload.status,
            statusLabel: action.payload.statusLabel,
          }
          : item,
      );
    },
    citizenAppealUpdateError: (state, action: PayloadAction<string>) => {
      state.updateLoading = false;
      state.updateError = action.payload;
    },
  },
});

export const {
  citizenAppealListFetch,
  citizenAppealListKeySet,
  citizenAppealListFetched,
  citizenAppealListFetchError,
  citizenAppealFiltersChanged,
  citizenAppealFiltersReset,
  citizenAppealSortChanged,
  setSelectedCitizenAppeal,
  citizenAppealDetailFetch,
  citizenAppealDetailFetched,
  citizenAppealDetailFetchError,
  resetCitizenAppealDetail,
  citizenAppealUpdate,
  citizenAppealUpdated,
  citizenAppealUpdateError,
} = citizenAppealsSlice.actions;

export const { actions: citizenAppealsActions, reducer: citizenAppealsReducer } = citizenAppealsSlice;
export default citizenAppealsReducer;
