import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { DEFAULT_CITIZEN_APPEAL_PAGE_SIZE } from '@/features/CitizenAppeals/constants';
import type {
  CitizenAppealDetail,
  CitizenAppealFilters,
  CitizenAppealListApiResponse,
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

const initialState: CitizenAppealsState = {
  items: [],
  page: 1,
  pageSize: DEFAULT_CITIZEN_APPEAL_PAGE_SIZE,
  total: 0,
  filters: DEFAULT_FILTERS,
  loading: false,
  error: null,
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
      state.page = action.payload.pagination.current_page;
      state.pageSize = action.payload.pagination.items_per_page;
      state.total = action.payload.pagination.total_items;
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
      state.page = 1;
    },
    citizenAppealDetailFetch: (state) => {
      state.detailLoading = true;
      state.detailError = null;
    },
    citizenAppealDetailFetched: (state, action: PayloadAction<CitizenAppealDetail>) => {
      state.detailLoading = false;
      state.detail = action.payload;
    },
    citizenAppealDetailFetchError: (state, action: PayloadAction<string>) => {
      state.detailLoading = false;
      state.detailError = action.payload;
    },
    citizenAppealUpdate: (state) => {
      state.updateLoading = true;
      state.updateError = null;
    },
    citizenAppealUpdated: (state, action: PayloadAction<CitizenAppealDetail>) => {
      state.updateLoading = false;
      state.detail = action.payload;
      state.items = state.items.map((item) =>
        item.id === action.payload.id
          ? {
            ...item,
            status: action.payload.status,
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
  citizenAppealListFetched,
  citizenAppealListFetchError,
  citizenAppealFiltersChanged,
  citizenAppealFiltersReset,
  citizenAppealDetailFetch,
  citizenAppealDetailFetched,
  citizenAppealDetailFetchError,
  citizenAppealUpdate,
  citizenAppealUpdated,
  citizenAppealUpdateError,
} = citizenAppealsSlice.actions;

export const { actions: citizenAppealsActions, reducer: citizenAppealsReducer } = citizenAppealsSlice;
export default citizenAppealsReducer;
