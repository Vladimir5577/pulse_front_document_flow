import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  VacancyDetail,
  VacancyFilters,
  VacancyListApiResponse,
  VacanciesState,
} from '@/types/features/vacancies';

import { DEFAULT_VACANCY_PAGE_SIZE } from '@/features/Vacancies/constants';

const DEFAULT_FILTERS: VacancyFilters = {
  search: '',
  city: '',
  employmentType: '',
  experience: '',
  isPublished: '',
};

const initialState: VacanciesState = {
  items: [],
  page: 1,
  pageSize: DEFAULT_VACANCY_PAGE_SIZE,
  total: 0,
  filters: DEFAULT_FILTERS,
  loading: false,
  error: null,
  detail: null,
  detailLoading: false,
  detailError: null,
  createLoading: false,
  createError: null,
  updateLoading: false,
  updateError: null,
  publishLoading: false,
};

const vacancySlice = createSlice({
  name: 'vacancies',
  initialState,
  reducers: {
    vacancyListFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    vacancyListFetched: (state, action: PayloadAction<VacancyListApiResponse>) => {
      state.loading = false;
      state.items = action.payload.items;
      state.page = action.payload.pagination.current_page;
      state.pageSize = action.payload.pagination.items_per_page;
      state.total = action.payload.pagination.total_items;
    },
    vacancyListFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    vacancyFiltersChanged: (state, action: PayloadAction<Partial<VacancyFilters>>) => {
      state.filters = { ...state.filters, ...action.payload };
      state.page = 1;
    },
    vacancyFiltersReset: (state) => {
      state.filters = DEFAULT_FILTERS;
      state.page = 1;
    },
    vacancyDetailFetch: (state) => {
      state.detailLoading = true;
      state.detailError = null;
    },
    vacancyDetailFetched: (state, action: PayloadAction<VacancyDetail>) => {
      state.detailLoading = false;
      state.detail = action.payload;
    },
    vacancyDetailFetchError: (state, action: PayloadAction<string>) => {
      state.detailLoading = false;
      state.detailError = action.payload;
    },
    vacancyCreate: (state) => {
      state.createLoading = true;
      state.createError = null;
    },
    vacancyCreated: (state, action: PayloadAction<VacancyDetail>) => {
      state.createLoading = false;
      state.detail = action.payload;
    },
    vacancyCreateError: (state, action: PayloadAction<string>) => {
      state.createLoading = false;
      state.createError = action.payload;
    },
    vacancyUpdate: (state) => {
      state.updateLoading = true;
      state.updateError = null;
    },
    vacancyUpdated: (state, action: PayloadAction<VacancyDetail>) => {
      state.updateLoading = false;
      state.detail = action.payload;
      state.items = state.items.map((item) =>
        item.id === action.payload.id
          ? {
            ...item,
            title: action.payload.title,
            salary: action.payload.salary,
            city: action.payload.city,
            employmentType: action.payload.employmentType,
            experience: action.payload.experience,
            isPublished: action.payload.isPublished,
            createdAt: action.payload.createdAt,
          }
          : item,
      );
    },
    vacancyUpdateError: (state, action: PayloadAction<string>) => {
      state.updateLoading = false;
      state.updateError = action.payload;
    },
    vacancyPublish: (state) => {
      state.publishLoading = true;
    },
    vacancyPublished: (state, action: PayloadAction<VacancyDetail>) => {
      state.publishLoading = false;
      state.detail = action.payload;
      state.items = state.items.map((item) =>
        item.id === action.payload.id ? { ...item, isPublished: action.payload.isPublished } : item,
      );
    },
    vacancyPublishError: (state) => {
      state.publishLoading = false;
    },
  },
});

export const {
  vacancyListFetch,
  vacancyListFetched,
  vacancyListFetchError,
  vacancyFiltersChanged,
  vacancyFiltersReset,
  vacancyDetailFetch,
  vacancyDetailFetched,
  vacancyDetailFetchError,
  vacancyCreate,
  vacancyCreated,
  vacancyCreateError,
  vacancyUpdate,
  vacancyUpdated,
  vacancyUpdateError,
  vacancyPublish,
  vacancyPublished,
  vacancyPublishError,
} = vacancySlice.actions;

export const { actions: vacancyActions, reducer: vacancyReducer } = vacancySlice;
export default vacancyReducer;
