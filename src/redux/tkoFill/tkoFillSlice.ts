import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  TkoDayReportResponse,
  TkoFillState,
  TkoMachineryVehicleItem,
  TkoWeekPolygonCount,
} from '@/types/features/tkoFill';

const initialState: TkoFillState = {
  fillData: null,
  fillLoading: false,
  fillError: null,
  fillSaving: false,

  machineryVehicles: [],
  machineryVehiclesLoading: false,
  machineryVehiclesError: null,
  machineryVehicleSaving: false,

  weekPolygonCounts: {},
  weekPolygonCountsLoading: false,
  weekPolygonCountsError: null,
};

const tkoFillSlice = createSlice({
  name: 'tkoFill',
  initialState,
  reducers: {
    fillFetch(state) {
      state.fillLoading = true;
      state.fillError = null;
    },
    fillFetched(state, action: PayloadAction<TkoDayReportResponse>) {
      state.fillLoading = false;
      state.fillData = action.payload;
    },
    fillFetchError(state, action: PayloadAction<string>) {
      state.fillLoading = false;
      state.fillError = action.payload;
    },
    fillSaveStart(state) {
      state.fillSaving = true;
    },
    fillSaveEnd(state) {
      state.fillSaving = false;
    },

    machineryVehiclesFetch(state) {
      state.machineryVehiclesLoading = true;
      state.machineryVehiclesError = null;
    },
    machineryVehiclesFetched(state, action: PayloadAction<TkoMachineryVehicleItem[]>) {
      state.machineryVehiclesLoading = false;
      state.machineryVehicles = action.payload;
    },
    machineryVehiclesFetchError(state, action: PayloadAction<string>) {
      state.machineryVehiclesLoading = false;
      state.machineryVehiclesError = action.payload;
    },
    machineryVehicleSaveStart(state) {
      state.machineryVehicleSaving = true;
    },
    machineryVehicleSaveEnd(state) {
      state.machineryVehicleSaving = false;
    },

    weekPolygonCountsFetch(state) {
      state.weekPolygonCountsLoading = true;
      state.weekPolygonCountsError = null;
    },
    weekPolygonCountsFetched(state, action: PayloadAction<TkoWeekPolygonCount[]>) {
      state.weekPolygonCountsLoading = false;
      state.weekPolygonCountsError = null;
      for (const item of action.payload) {
        state.weekPolygonCounts[item.week] = item;
      }
    },
    weekPolygonCountsFetchError(state, action: PayloadAction<string>) {
      state.weekPolygonCountsLoading = false;
      state.weekPolygonCountsError = action.payload;
    },
  },
});

export const {
  fillFetch,
  fillFetched,
  fillFetchError,
  fillSaveStart,
  fillSaveEnd,
  machineryVehiclesFetch,
  machineryVehiclesFetched,
  machineryVehiclesFetchError,
  machineryVehicleSaveStart,
  machineryVehicleSaveEnd,
  weekPolygonCountsFetch,
  weekPolygonCountsFetched,
  weekPolygonCountsFetchError,
} = tkoFillSlice.actions;

export default tkoFillSlice.reducer;
