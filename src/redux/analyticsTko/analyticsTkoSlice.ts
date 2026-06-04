import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { AnalyticsTkoState, AnalyticsTkoWeekApiResponse } from '@/types/features/analyticsTko';

const initialState: AnalyticsTkoState = {
  weekData: null,
  loading: false,
  error: null,
};

const analyticsTkoSlice = createSlice({
  name: 'analyticsTko',
  initialState,
  reducers: {
    tkoWeekDataFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    tkoWeekDataFetched: (state, action: PayloadAction<AnalyticsTkoWeekApiResponse>) => {
      state.loading = false;
      state.weekData = action.payload;
    },
    tkoWeekDataFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
  },
});

export const { tkoWeekDataFetch, tkoWeekDataFetched, tkoWeekDataFetchError } = analyticsTkoSlice.actions;

export const { actions: analyticsTkoActions, reducer: analyticsTkoReducer } = analyticsTkoSlice;
export default analyticsTkoReducer;
