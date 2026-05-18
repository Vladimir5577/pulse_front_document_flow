import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/config';
import type {
  OrganizationDetail,
  OrganizationsListResponse,
  OrganizationsState,
  OrganizationUser,
  OrganizationViewResponse,
} from '@/types/features/organizations';

const initialState: OrganizationsState = {
  items: [],
  pagination: null,
  search: '',
  page: DEFAULT_PAGE,
  pageSize: DEFAULT_PAGE_SIZE,
  loading: false,
  error: null,
  view: {
    data: null,
    users: [],
    loading: false,
    error: null,
  },
};

const organizationsSlice = createSlice({
  name: 'organizations',
  initialState,
  reducers: {
    // -----------------------------------------------------------------------
    // List
    // -----------------------------------------------------------------------
    organizationsListFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    organizationsListFetched: (
      state,
      action: PayloadAction<{
        response: OrganizationsListResponse;
        search: string;
        page: number;
        pageSize: number;
      }>,
    ) => {
      state.loading = false;
      state.items = action.payload.response.organizations;
      state.pagination = action.payload.response.pagination;
      state.search = action.payload.search;
      state.page = action.payload.page;
      state.pageSize = action.payload.pageSize;
    },
    organizationsListFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    setOrganizationsQuery: (
      state,
      action: PayloadAction<{ search?: string; page?: number; pageSize?: number }>,
    ) => {
      if (action.payload.search !== undefined) {
        state.search = action.payload.search;
      }
      if (action.payload.page !== undefined) {
        state.page = action.payload.page;
      }
      if (action.payload.pageSize !== undefined) {
        state.pageSize = action.payload.pageSize;
      }
    },
    resetOrganizationsList: (state) => {
      state.items = initialState.items;
      state.pagination = initialState.pagination;
      state.search = initialState.search;
      state.page = initialState.page;
      state.pageSize = initialState.pageSize;
      state.loading = initialState.loading;
      state.error = initialState.error;
    },

    // -----------------------------------------------------------------------
    // View  (`GET /spa/api/organizations/{id}`)
    // -----------------------------------------------------------------------
    organizationViewFetch: (state) => {
      state.view.loading = true;
      state.view.error = null;
    },
    organizationViewFetched: (
      state,
      action: PayloadAction<OrganizationViewResponse>,
    ) => {
      state.view.loading = false;
      state.view.data = action.payload.organization;
      state.view.users = action.payload.users;
    },
    organizationViewFetchError: (state, action: PayloadAction<string>) => {
      state.view.loading = false;
      state.view.error = action.payload;
    },
    resetOrganizationView: (state) => {
      state.view = initialState.view;
    },
  },
});

export const {
  organizationsListFetch,
  organizationsListFetched,
  organizationsListFetchError,
  setOrganizationsQuery,
  resetOrganizationsList,
  organizationViewFetch,
  organizationViewFetched,
  organizationViewFetchError,
  resetOrganizationView,
} = organizationsSlice.actions;

export const { actions: organizationsActions, reducer: organizationsReducer } = organizationsSlice;
export default organizationsReducer;
