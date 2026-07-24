import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { DEFAULT_VACANCY_PAGE_SIZE } from '@/features/Vacancies/constants';
import type {
  VacancyDetail,
  VacancyFilters,
  VacancyListApiResponse,
  VacanciesState,
} from '@/types/features/vacancies';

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
  selectedVacancyId: null,
  detail: null,
  detailLoading: false,
  detailError: null,
  publishLoading: false,
  saveLoading: false,
  saveError: null,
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
      state.page = action.payload.pagination.page;
      state.pageSize = action.payload.pagination.limit;
      state.total = action.payload.pagination.total;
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
    setSelectedVacancy: (state, action: PayloadAction<number | null>) => {
      const next = action.payload;
      state.selectedVacancyId = next;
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
    vacancyDetailFetch: (state) => {
      state.detailLoading = true;
      state.detailError = null;
      state.detail = null;
    },
    vacancyDetailFetched: (state, action: PayloadAction<VacancyDetail>) => {
      // Игнор только late-response при уже выбранной *другой* вакансии в панели.
      if (
        state.selectedVacancyId != null
        && state.selectedVacancyId !== action.payload.id
      ) {
        return;
      }
      state.detailLoading = false;
      state.detail = action.payload;
    },
    vacancyDetailFetchError: (state, action: PayloadAction<string>) => {
      state.detailLoading = false;
      state.detailError = action.payload;
    },
    resetVacancyDetail: (state) => {
      state.detail = null;
      state.detailLoading = false;
      state.detailError = null;
    },
    vacancyPublish: (state) => {
      state.publishLoading = true;
    },
    vacancyPublished: (state, action: PayloadAction<VacancyDetail>) => {
      state.publishLoading = false;
      if (state.selectedVacancyId === action.payload.id) {
        state.detail = action.payload;
      }
      state.items = state.items.map((item) =>
        item.id === action.payload.id
          ? { ...item, isPublished: action.payload.isPublished }
          : item,
      );
    },
    vacancyPublishError: (state) => {
      state.publishLoading = false;
    },
    vacancySave: (state) => {
      state.saveLoading = true;
      state.saveError = null;
    },
    vacancySaved: (state, action: PayloadAction<VacancyDetail>) => {
      state.saveLoading = false;
      state.detail = action.payload;
      const listItem = {
        id: action.payload.id,
        slug: action.payload.slug,
        title: action.payload.title,
        salary: action.payload.salary,
        city: action.payload.city,
        isPublished: action.payload.isPublished,
        sortOrder: action.payload.sortOrder,
        createdAt: action.payload.createdAt,
      };
      const index = state.items.findIndex((item) => item.id === action.payload.id);
      if (index >= 0) {
        state.items[index] = listItem;
      } else {
        state.items = [listItem, ...state.items];
        state.total += 1;
      }
    },
    vacancySaveError: (state, action: PayloadAction<string>) => {
      state.saveLoading = false;
      state.saveError = action.payload;
    },
  },
});

export const {
  vacancyListFetch,
  vacancyListFetched,
  vacancyListFetchError,
  vacancyFiltersChanged,
  vacancyFiltersReset,
  setSelectedVacancy,
  vacancyDetailFetch,
  vacancyDetailFetched,
  vacancyDetailFetchError,
  resetVacancyDetail,
  vacancyPublish,
  vacancyPublished,
  vacancyPublishError,
  vacancySave,
  vacancySaved,
  vacancySaveError,
} = vacancySlice.actions;

export const { actions: vacancyActions, reducer: vacancyReducer } = vacancySlice;
export default vacancyReducer;
