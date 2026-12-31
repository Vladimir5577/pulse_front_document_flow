import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  PolygonActivityItem,
  PolygonItem,
  PolygonPagination,
  PolygonsState,
  PolygonVehicleItem,
  PolygonWeighingItem,
  PolygonWeighingSummary,
  TkoOrganizationItem,
} from '@/types/features/polygons';

const EMPTY_PAGINATION: PolygonPagination = {
  current_page: 1,
  total_pages: 1,
  total_items: 0,
  items_per_page: 25,
};

const initialState: PolygonsState = {
  polygons: [],
  weighGatePassword: '',
  polygonsLoading: false,
  polygonsError: null,
  polygonSaveLoading: false,

  activity: [],
  activityPagination: EMPTY_PAGINATION,
  activityLoading: false,
  activityError: null,

  weighings: [],
  weighingsSummary: {
    total_count: 0,
    total_weight_kg: 0,
  },
  weighingsPagination: EMPTY_PAGINATION,
  weighingsLoading: false,
  weighingsError: null,

  vehicles: [],
  vehiclesPagination: EMPTY_PAGINATION,
  vehiclesLoading: false,
  vehiclesError: null,
  vehicleSaveLoading: false,

  organizations: [],
  organizationsLoading: false,
  organizationsError: null,
  organizationSaveLoading: false,
};

const polygonsSlice = createSlice({
  name: 'polygons',
  initialState,
  reducers: {
    polygonsFetch(state) {
      state.polygonsLoading = true;
      state.polygonsError = null;
    },
    polygonsFetched(
      state,
      action: PayloadAction<{ items: PolygonItem[]; weighGatePassword: string }>,
    ) {
      state.polygonsLoading = false;
      state.polygons = action.payload.items;
      state.weighGatePassword = action.payload.weighGatePassword;
    },
    polygonsFetchError(state, action: PayloadAction<string>) {
      state.polygonsLoading = false;
      state.polygonsError = action.payload;
    },
    polygonSaveStart(state) {
      state.polygonSaveLoading = true;
    },
    polygonSaveEnd(state) {
      state.polygonSaveLoading = false;
    },
    polygonsReordered(state, action: PayloadAction<PolygonItem[]>) {
      state.polygons = action.payload;
    },

    activityFetch(state) {
      state.activityLoading = true;
      state.activityError = null;
    },
    activityFetched(
      state,
      action: PayloadAction<{
        items: PolygonActivityItem[];
        pagination: PolygonPagination;
      }>,
    ) {
      state.activityLoading = false;
      state.activity = action.payload.items;
      state.activityPagination = action.payload.pagination;
    },
    activityFetchError(state, action: PayloadAction<string>) {
      state.activityLoading = false;
      state.activityError = action.payload;
    },

    weighingsFetch(state) {
      state.weighingsLoading = true;
      state.weighingsError = null;
    },
    weighingsFetched(
      state,
      action: PayloadAction<{
        items: PolygonWeighingItem[];
        summary: PolygonWeighingSummary;
        pagination: PolygonPagination;
      }>,
    ) {
      state.weighingsLoading = false;
      state.weighings = action.payload.items;
      state.weighingsSummary = action.payload.summary;
      state.weighingsPagination = action.payload.pagination;
    },
    weighingsFetchError(state, action: PayloadAction<string>) {
      state.weighingsLoading = false;
      state.weighingsError = action.payload;
    },

    vehiclesFetch(state) {
      state.vehiclesLoading = true;
      state.vehiclesError = null;
    },
    vehiclesFetched(
      state,
      action: PayloadAction<{
        items: PolygonVehicleItem[];
        pagination: PolygonPagination;
      }>,
    ) {
      state.vehiclesLoading = false;
      state.vehicles = action.payload.items;
      state.vehiclesPagination = action.payload.pagination;
    },
    vehiclesFetchError(state, action: PayloadAction<string>) {
      state.vehiclesLoading = false;
      state.vehiclesError = action.payload;
    },

    vehicleSaveStart(state) {
      state.vehicleSaveLoading = true;
    },
    vehicleSaveEnd(state) {
      state.vehicleSaveLoading = false;
    },

    organizationsFetch(state) {
      state.organizationsLoading = true;
      state.organizationsError = null;
    },
    organizationsFetched(state, action: PayloadAction<TkoOrganizationItem[]>) {
      state.organizationsLoading = false;
      state.organizations = action.payload;
    },
    organizationsFetchError(state, action: PayloadAction<string>) {
      state.organizationsLoading = false;
      state.organizationsError = action.payload;
    },
    organizationSaveStart(state) {
      state.organizationSaveLoading = true;
    },
    organizationSaveEnd(state) {
      state.organizationSaveLoading = false;
    },
  },
});

export const {
  polygonsFetch,
  polygonsFetched,
  polygonsFetchError,
  polygonSaveStart,
  polygonSaveEnd,
  polygonsReordered,
  activityFetch,
  activityFetched,
  activityFetchError,
  weighingsFetch,
  weighingsFetched,
  weighingsFetchError,
  vehiclesFetch,
  vehiclesFetched,
  vehiclesFetchError,
  vehicleSaveStart,
  vehicleSaveEnd,
  organizationsFetch,
  organizationsFetched,
  organizationsFetchError,
  organizationSaveStart,
  organizationSaveEnd,
} = polygonsSlice.actions;

export default polygonsSlice.reducer;
