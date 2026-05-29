import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export interface AnalyticsFiltersState {
  limit: number;
  offset: number;
}

const initialState: AnalyticsFiltersState = {
  limit: -1,
  offset: -1,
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
      action: PayloadAction<Partial<Pick<AnalyticsFiltersState, 'limit' | 'offset'>>>,
    ) => {
      if (action.payload.limit !== undefined) {
        state.limit = action.payload.limit;
      }
      if (action.payload.offset !== undefined) {
        state.offset = action.payload.offset;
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
