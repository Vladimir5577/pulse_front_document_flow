import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  AnalyticsAppealsState,
  AnalyticsCitizenAppealsDashboardApiData,
  AnalyticsCitizenAppealsDashboardData,
} from '@/types/features/analyticsAppeals';

function enrichAppealsDashboardData(
  data: AnalyticsCitizenAppealsDashboardApiData,
): AnalyticsCitizenAppealsDashboardData {
  return {
    ...data,
    weeks: data.weeks.map((week) => {
      const { totalCalls, totalAppeals } = Object.values(week.cities).reduce(
        (acc, city) => ({
          totalCalls: acc.totalCalls + city.calls,
          totalAppeals: acc.totalAppeals + city.appeals,
        }),
        { totalCalls: 0, totalAppeals: 0 },
      );

      return { ...week, totalCalls, totalAppeals };
    }),
  };
}

const initialState: AnalyticsAppealsState = {
  dashboardData: null,
  loading: false,
  error: null,
};

const analyticsAppealsSlice = createSlice({
  name: 'analyticsAppeals',
  initialState,
  reducers: {
    appealsDashboardDataFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    appealsDashboardDataFetched: (state, action: PayloadAction<AnalyticsCitizenAppealsDashboardApiData>) => {
      state.loading = false;
      state.dashboardData = enrichAppealsDashboardData(action.payload);
    },
    appealsDashboardDataFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
  },
});

export const {
  appealsDashboardDataFetch,
  appealsDashboardDataFetched,
  appealsDashboardDataFetchError,
} = analyticsAppealsSlice.actions;

export const { actions: analyticsAppealsActions, reducer: analyticsAppealsReducer } = analyticsAppealsSlice;
export default analyticsAppealsReducer;
