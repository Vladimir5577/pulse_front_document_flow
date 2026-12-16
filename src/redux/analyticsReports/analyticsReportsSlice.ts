import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { DEFAULT_PAGE } from '@/config';
import type {
  AnalyticsAvailableBoardItem,
  AnalyticsReportListFilters,
  AnalyticsReportListItem,
  AnalyticsReportsListApiResponse,
  AnalyticsReportsState,
} from '@/types/features/analyticsReports';

const DEFAULT_REPORTS_PAGE_SIZE = 20;

const initialState: AnalyticsReportsState = {
  hasOrganization: true,
  items: [],
  pagination: {
    current_page: DEFAULT_PAGE,
    total_pages: 1,
    total_items: 0,
    items_per_page: DEFAULT_REPORTS_PAGE_SIZE,
  },
  filterOptions: {
    boards: [],
    organizations: [],
  },
  filters: {
    boardId: null,
    organizationId: null,
    status: '',
  },
  page: DEFAULT_PAGE,
  pageSize: DEFAULT_REPORTS_PAGE_SIZE,
  loading: false,
  error: null,
  availableBoards: [],
  availableBoardsLoading: false,
  availableBoardsError: null,
  actionBusyIds: {},
};

const analyticsReportsSlice = createSlice({
  name: 'analyticsReports',
  initialState,
  reducers: {
    setReportsPage: (state, action: PayloadAction<number>) => {
      state.page = action.payload;
    },
    setReportsFilters: (state, action: PayloadAction<Partial<AnalyticsReportListFilters>>) => {
      state.filters = {
        ...state.filters,
        ...action.payload,
      };
      state.page = DEFAULT_PAGE;
    },
    resetReportsFilters: (state) => {
      state.filters = {
        boardId: null,
        organizationId: null,
        status: '',
      };
      state.page = DEFAULT_PAGE;
    },
    reportsListFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    reportsListFetched: (
      state,
      action: PayloadAction<{
        response: AnalyticsReportsListApiResponse;
        page: number;
        pageSize: number;
      }>,
    ) => {
      state.loading = false;
      state.hasOrganization = action.payload.response.hasOrganization;
      state.items = action.payload.response.items;
      state.pagination = action.payload.response.pagination;
      state.filterOptions = action.payload.response.filters;
      state.page = action.payload.page;
      state.pageSize = action.payload.pageSize;
    },
    reportsListFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    availableBoardsFetch: (state) => {
      state.availableBoardsLoading = true;
      state.availableBoardsError = null;
    },
    availableBoardsFetched: (state, action: PayloadAction<AnalyticsAvailableBoardItem[]>) => {
      state.availableBoardsLoading = false;
      state.availableBoards = action.payload;
    },
    availableBoardsFetchError: (state, action: PayloadAction<string>) => {
      state.availableBoardsLoading = false;
      state.availableBoardsError = action.payload;
    },
    reportActionStart: (state, action: PayloadAction<number>) => {
      state.actionBusyIds[action.payload] = true;
    },
    reportActionEnd: (state, action: PayloadAction<number>) => {
      delete state.actionBusyIds[action.payload];
    },
    reportListItemUpdated: (state, action: PayloadAction<AnalyticsReportListItem>) => {
      const idx = state.items.findIndex((item) => item.id === action.payload.id);
      if (idx !== -1) {
        state.items[idx] = action.payload;
      }
    },
  },
});

export const {
  setReportsPage,
  setReportsFilters,
  resetReportsFilters,
  reportsListFetch,
  reportsListFetched,
  reportsListFetchError,
  availableBoardsFetch,
  availableBoardsFetched,
  availableBoardsFetchError,
  reportActionStart,
  reportActionEnd,
  reportListItemUpdated,
} = analyticsReportsSlice.actions;

export const { actions: analyticsReportsActions, reducer: analyticsReportsReducer } = analyticsReportsSlice;
export default analyticsReportsReducer;
