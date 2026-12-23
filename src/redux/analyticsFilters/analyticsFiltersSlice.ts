import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AnalyticsReportTypeValue } from '@/types/features/analyticsReports';

export interface AnalyticsFiltersState {
  limit: number;
  offset: number;
  reportType: AnalyticsReportTypeValue | null;
}

export const DEFAULT_ANALYTICS_PERIOD_WEEKS = 10;

const initialState: AnalyticsFiltersState = {
  limit: DEFAULT_ANALYTICS_PERIOD_WEEKS,
  offset: 0,
  reportType: null,
};

const analyticsFiltersSlice = createSlice({
  name: 'analyticsFilters',
  initialState,
  reducers: {
    setLimit: (state, action: PayloadAction<number>) => {
      state.limit = action.payload;
    },
    setOffset: (state, action: PayloadAction<number>) => {
      state.offset = action.payload;
    },
    setAnalyticsFilters: (
      state,
      action: PayloadAction<Partial<Pick<AnalyticsFiltersState, 'limit' | 'offset' | 'reportType'>>>,
    ) => {
      if (action.payload.limit !== undefined) {
        state.limit = action.payload.limit;
      }
      if (action.payload.offset !== undefined) {
        state.offset = action.payload.offset;
      }
      if (action.payload.reportType !== undefined) {
        state.reportType = action.payload.reportType;
      }
    },
    resetAnalyticsFilters: () => initialState,
  },
});

export const {
  setLimit,
  setOffset,
  setAnalyticsFilters,
  resetAnalyticsFilters,
} = analyticsFiltersSlice.actions;

export const { actions: analyticsFiltersActions, reducer: analyticsFiltersReducer } =
  analyticsFiltersSlice;
export default analyticsFiltersReducer;
