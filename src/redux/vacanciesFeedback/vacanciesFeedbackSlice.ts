import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { DEFAULT_VACANCY_FEEDBACK_PAGE_SIZE } from '@/features/VacanciesFeedback/constants';
import type {
  VacanciesFeedbackState,
  VacancyFeedbackDetail,
  VacancyFeedbackFilters,
  VacancyFeedbackListApiResponse,
} from '@/types/features/vacanciesFeedback';

const DEFAULT_FILTERS: VacancyFeedbackFilters = {
  search: '',
  status: '',
  vacancyId: '',
  dateFrom: '',
  dateTo: '',
};

const initialState: VacanciesFeedbackState = {
  items: [],
  page: 1,
  pageSize: DEFAULT_VACANCY_FEEDBACK_PAGE_SIZE,
  total: 0,
  filters: DEFAULT_FILTERS,
  loading: false,
  error: null,
  selectedFeedbackId: null,
  detail: null,
  detailLoading: false,
  detailError: null,
  updateLoading: false,
  updateError: null,
};

const vacanciesFeedbackSlice = createSlice({
  name: 'vacanciesFeedback',
  initialState,
  reducers: {
    vacancyFeedbackListFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    vacancyFeedbackListFetched: (
      state,
      action: PayloadAction<VacancyFeedbackListApiResponse>,
    ) => {
      state.loading = false;
      state.items = action.payload.items;
      state.page = action.payload.pagination.page;
      state.pageSize = action.payload.pagination.limit;
      state.total = action.payload.pagination.total;
    },
    vacancyFeedbackListFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    vacancyFeedbackFiltersChanged: (
      state,
      action: PayloadAction<Partial<VacancyFeedbackFilters>>,
    ) => {
      state.filters = { ...state.filters, ...action.payload };
      state.page = 1;
    },
    vacancyFeedbackFiltersReset: (state) => {
      state.filters = DEFAULT_FILTERS;
      state.page = 1;
    },
    setSelectedFeedback: (state, action: PayloadAction<number | null>) => {
      const next = action.payload;
      state.selectedFeedbackId = next;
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
    vacancyFeedbackDetailFetch: (state) => {
      state.detailLoading = true;
      state.detailError = null;
      state.detail = null;
    },
    vacancyFeedbackDetailFetched: (
      state,
      action: PayloadAction<VacancyFeedbackDetail>,
    ) => {
      if (
        state.selectedFeedbackId != null
        && state.selectedFeedbackId !== action.payload.id
      ) {
        return;
      }
      state.detailLoading = false;
      state.detail = action.payload;
    },
    vacancyFeedbackDetailFetchError: (state, action: PayloadAction<string>) => {
      state.detailLoading = false;
      state.detailError = action.payload;
    },
    resetVacancyFeedbackDetail: (state) => {
      state.detail = null;
      state.detailLoading = false;
      state.detailError = null;
    },
    vacancyFeedbackUpdate: (state) => {
      state.updateLoading = true;
      state.updateError = null;
    },
    vacancyFeedbackUpdated: (
      state,
      action: PayloadAction<VacancyFeedbackDetail>,
    ) => {
      state.updateLoading = false;
      state.detail = action.payload;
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
    vacancyFeedbackUpdateError: (state, action: PayloadAction<string>) => {
      state.updateLoading = false;
      state.updateError = action.payload;
    },
  },
});

export const {
  vacancyFeedbackListFetch,
  vacancyFeedbackListFetched,
  vacancyFeedbackListFetchError,
  vacancyFeedbackFiltersChanged,
  vacancyFeedbackFiltersReset,
  setSelectedFeedback,
  vacancyFeedbackDetailFetch,
  vacancyFeedbackDetailFetched,
  vacancyFeedbackDetailFetchError,
  resetVacancyFeedbackDetail,
  vacancyFeedbackUpdate,
  vacancyFeedbackUpdated,
  vacancyFeedbackUpdateError,
} = vacanciesFeedbackSlice.actions;

export const {
  actions: vacanciesFeedbackActions,
  reducer: vacanciesFeedbackReducer,
} = vacanciesFeedbackSlice;
export default vacanciesFeedbackReducer;
