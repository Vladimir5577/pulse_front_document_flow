import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { AnalyticsDashboardData, AnalyticsState } from '@/types/features/analytics';

const initialState: AnalyticsState = {
  dashboardData: null,
  visualData: null,
  loading: false,
  error: null,
};

const analyticsSlice = createSlice({
  name: 'analytics',
  initialState,
  reducers: {
    dashboardDataFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    dashboardDataFetched: (state, action: PayloadAction<AnalyticsDashboardData>) => {
      state.loading = false;
      state.dashboardData = action.payload;
      const dashboardData = action.payload;

      const receivableTrend = dashboardData.finance.trends.receivableTotal;
      const receivableCurrent = receivableTrend[receivableTrend.length - 1];
      const receivableChange = receivableCurrent - receivableTrend[receivableTrend.length - 2];
      const labels = dashboardData.labels;
      state.visualData = {
        analyticsMain: {
          receivable: {
            changePercent: (receivableChange < 0 ? '-' : '+') + (receivableChange / receivableCurrent * 100).toFixed(2) + '%',
            changeDirection: receivableChange > 0 ? 'up' : 'down',
            current: (receivableCurrent / 1000000).toFixed(1),
            trend: receivableTrend,
            trendWithValues: receivableTrend.map((it: number, i: number) => ({
              value: it,
              label: labels[i]
            }))
          }
        }
      };
    },
    dashboardDataFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
  },
});

export const { dashboardDataFetch, dashboardDataFetched, dashboardDataFetchError } = analyticsSlice.actions;

export const { actions: analyticsActions, reducer: analyticsReducer } = analyticsSlice;
export default analyticsReducer;
