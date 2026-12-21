import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { DEFAULT_PAGE } from '@/config';
import type {
  AnalyticsAdminBoardItem,
  AnalyticsAdminBoardsMeta,
  AnalyticsAdminMetricItem,
  AnalyticsAdminMetricsFilters,
  AnalyticsAdminMetricsMeta,
  AnalyticsAdminMetricsPagination,
  AnalyticsAdminMetricsSort,
  AnalyticsAdminVersionEditorResponse,
  AnalyticsVersionAction,
} from '@/types/features/analyticsSettings';

const DEFAULT_METRICS_PAGE_SIZE = 20;

const INITIAL_METRICS_FILTERS: AnalyticsAdminMetricsFilters = {
  search: '',
  category: '',
  type: '',
  isActive: '',
};

const EMPTY_METRICS_META: AnalyticsAdminMetricsMeta = {
  categories: [],
  types: [],
  distinctTypes: [],
  aggregationTypes: [],
  inputTypes: [],
};

const EMPTY_BOARDS_META: AnalyticsAdminBoardsMeta = {
  categories: [],
  periodTypes: [],
  roles: [],
};

export interface AnalyticsSettingsState {
  // Метрики
  metrics: AnalyticsAdminMetricItem[];
  metricsMeta: AnalyticsAdminMetricsMeta;
  metricsFilters: AnalyticsAdminMetricsFilters;
  metricsSort: AnalyticsAdminMetricsSort | null;
  metricsPage: number;
  metricsPageSize: number;
  metricsPagination: AnalyticsAdminMetricsPagination;
  metricsLoading: boolean;
  metricsError: string | null;
  metricSaving: boolean;
  metricDeletingId: number | null;

  // Доски
  boards: AnalyticsAdminBoardItem[];
  boardsMeta: AnalyticsAdminBoardsMeta;
  boardsLoading: boolean;
  boardsError: string | null;
  boardSaving: boolean;
  boardDeletingId: number | null;

  // Карточка доски и версии
  boardDetail: AnalyticsAdminBoardItem | null;
  boardDetailLoading: boolean;
  boardDetailError: string | null;
  versionAction: AnalyticsVersionAction;

  // Редактор состава метрик версии
  versionEditor: AnalyticsAdminVersionEditorResponse | null;
  versionEditorLoading: boolean;
  versionEditorError: string | null;
  versionEditorSaving: boolean;
}

const initialState: AnalyticsSettingsState = {
  metrics: [],
  metricsMeta: EMPTY_METRICS_META,
  metricsFilters: INITIAL_METRICS_FILTERS,
  metricsSort: null,
  metricsPage: DEFAULT_PAGE,
  metricsPageSize: DEFAULT_METRICS_PAGE_SIZE,
  metricsPagination: {
    current_page: DEFAULT_PAGE,
    total_pages: 1,
    total_items: 0,
    items_per_page: DEFAULT_METRICS_PAGE_SIZE,
  },
  metricsLoading: false,
  metricsError: null,
  metricSaving: false,
  metricDeletingId: null,

  boards: [],
  boardsMeta: EMPTY_BOARDS_META,
  boardsLoading: false,
  boardsError: null,
  boardSaving: false,
  boardDeletingId: null,

  boardDetail: null,
  boardDetailLoading: false,
  boardDetailError: null,
  versionAction: null,

  versionEditor: null,
  versionEditorLoading: false,
  versionEditorError: null,
  versionEditorSaving: false,
};

const analyticsSettingsSlice = createSlice({
  name: 'analyticsSettings',
  initialState,
  reducers: {
    // --- Метрики ---
    setMetricsPage: (state, action: PayloadAction<number>) => {
      state.metricsPage = action.payload;
    },
    setMetricsFilters: (state, action: PayloadAction<Partial<AnalyticsAdminMetricsFilters>>) => {
      state.metricsFilters = { ...state.metricsFilters, ...action.payload };
      state.metricsPage = DEFAULT_PAGE;
    },
    setMetricsSort: (state, action: PayloadAction<AnalyticsAdminMetricsSort | null>) => {
      state.metricsSort = action.payload;
    },
    resetMetricsFilters: (state) => {
      state.metricsFilters = INITIAL_METRICS_FILTERS;
      state.metricsSort = null;
      state.metricsPage = DEFAULT_PAGE;
    },
    metricsFetchStart: (state) => {
      state.metricsLoading = true;
      state.metricsError = null;
    },
    metricsFetchSuccess: (
      state,
      action: PayloadAction<{
        items: AnalyticsAdminMetricItem[];
        pagination: AnalyticsAdminMetricsPagination;
        meta: AnalyticsAdminMetricsMeta;
      }>,
    ) => {
      state.metricsLoading = false;
      state.metrics = action.payload.items;
      state.metricsPagination = action.payload.pagination;
      state.metricsPage = action.payload.pagination.current_page;
      state.metricsMeta = action.payload.meta;
    },
    metricsFetchError: (state, action: PayloadAction<string>) => {
      state.metricsLoading = false;
      state.metricsError = action.payload;
    },
    metricSaveStart: (state) => {
      state.metricSaving = true;
    },
    metricSaveEnd: (state) => {
      state.metricSaving = false;
    },
    metricDeleteStart: (state, action: PayloadAction<number>) => {
      state.metricDeletingId = action.payload;
    },
    metricDeleteSuccess: (state, action: PayloadAction<number>) => {
      state.metrics = state.metrics.filter((item) => item.id !== action.payload);
    },
    metricDeleteEnd: (state) => {
      state.metricDeletingId = null;
    },

    // --- Доски ---
    boardsFetchStart: (state) => {
      state.boardsLoading = true;
      state.boardsError = null;
    },
    boardsFetchSuccess: (
      state,
      action: PayloadAction<{ items: AnalyticsAdminBoardItem[]; meta: AnalyticsAdminBoardsMeta }>,
    ) => {
      state.boardsLoading = false;
      state.boards = action.payload.items;
      state.boardsMeta = action.payload.meta;
    },
    boardsFetchError: (state, action: PayloadAction<string>) => {
      state.boardsLoading = false;
      state.boardsError = action.payload;
    },
    boardSaveStart: (state) => {
      state.boardSaving = true;
    },
    boardSaveSuccess: (state, action: PayloadAction<AnalyticsAdminBoardItem>) => {
      const updated = action.payload;
      const idx = state.boards.findIndex((b) => b.id === updated.id);
      if (idx >= 0) {
        state.boards[idx] = updated;
      } else {
        state.boards.push(updated);
      }
      if (state.boardDetail?.id === updated.id) {
        state.boardDetail = updated;
      }
    },
    boardSaveEnd: (state) => {
      state.boardSaving = false;
    },
    boardDeleteStart: (state, action: PayloadAction<number>) => {
      state.boardDeletingId = action.payload;
    },
    boardDeleteSuccess: (state, action: PayloadAction<number>) => {
      state.boards = state.boards.filter((b) => b.id !== action.payload);
      if (state.boardDetail?.id === action.payload) {
        state.boardDetail = null;
      }
    },
    boardDeleteEnd: (state) => {
      state.boardDeletingId = null;
    },

    // --- Детали доски и версии ---
    boardDetailFetchStart: (state) => {
      state.boardDetailLoading = true;
      state.boardDetailError = null;
    },
    boardDetailFetchSuccess: (
      state,
      action: PayloadAction<{ item: AnalyticsAdminBoardItem; meta: AnalyticsAdminBoardsMeta }>,
    ) => {
      state.boardDetailLoading = false;
      state.boardDetail = action.payload.item;
      state.boardsMeta = action.payload.meta;
    },
    boardDetailFetchError: (state, action: PayloadAction<string>) => {
      state.boardDetailLoading = false;
      state.boardDetailError = action.payload;
      state.boardDetail = null;
    },
    boardDetailUpdated: (state, action: PayloadAction<AnalyticsAdminBoardItem>) => {
      state.boardDetail = action.payload;
      const idx = state.boards.findIndex((b) => b.id === action.payload.id);
      if (idx >= 0) {
        state.boards[idx] = action.payload;
      }
    },
    versionActionStart: (state, action: PayloadAction<NonNullable<AnalyticsVersionAction>>) => {
      state.versionAction = action.payload;
    },
    versionActionEnd: (state) => {
      state.versionAction = null;
    },

    // --- Редактор состава версии ---
    versionEditorFetchStart: (state) => {
      state.versionEditorLoading = true;
      state.versionEditorError = null;
    },
    versionEditorFetchSuccess: (state, action: PayloadAction<AnalyticsAdminVersionEditorResponse>) => {
      state.versionEditorLoading = false;
      state.versionEditor = action.payload;
    },
    versionEditorFetchError: (state, action: PayloadAction<string>) => {
      state.versionEditorLoading = false;
      state.versionEditorError = action.payload;
      state.versionEditor = null;
    },
    versionEditorSaveStart: (state) => {
      state.versionEditorSaving = true;
    },
    versionEditorSaveSuccess: (state, action: PayloadAction<AnalyticsAdminVersionEditorResponse>) => {
      state.versionEditor = action.payload;
    },
    versionEditorSaveEnd: (state) => {
      state.versionEditorSaving = false;
    },
  },
});

export const {
  setMetricsPage,
  setMetricsFilters,
  setMetricsSort,
  resetMetricsFilters,
  metricsFetchStart,
  metricsFetchSuccess,
  metricsFetchError,
  metricSaveStart,
  metricSaveEnd,
  metricDeleteStart,
  metricDeleteSuccess,
  metricDeleteEnd,
  boardsFetchStart,
  boardsFetchSuccess,
  boardsFetchError,
  boardSaveStart,
  boardSaveSuccess,
  boardSaveEnd,
  boardDeleteStart,
  boardDeleteSuccess,
  boardDeleteEnd,
  boardDetailFetchStart,
  boardDetailFetchSuccess,
  boardDetailFetchError,
  boardDetailUpdated,
  versionActionStart,
  versionActionEnd,
  versionEditorFetchStart,
  versionEditorFetchSuccess,
  versionEditorFetchError,
  versionEditorSaveStart,
  versionEditorSaveSuccess,
  versionEditorSaveEnd,
} = analyticsSettingsSlice.actions;

export default analyticsSettingsSlice.reducer;
