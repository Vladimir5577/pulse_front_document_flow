import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/config';
import type { UserRoleItem, UsersListResponse, UsersState } from '@/types/features/users';

const initialState: UsersState = {
  items: [],
  pagination: null,
  search: '',
  organizationId: null,
  page: DEFAULT_PAGE,
  pageSize: DEFAULT_PAGE_SIZE,
  loading: false,
  error: null,
  rolesList: [],
  rolesListLoading: false,
  rolesListError: null,
};

const usersSlice = createSlice({
  name: 'users',
  initialState,
  reducers: {
    usersListFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    usersListFetched: (
      state,
      action: PayloadAction<{
        response: UsersListResponse;
        search: string;
        organizationId: number | null;
        page: number;
        pageSize: number;
      }>,
    ) => {
      state.loading = false;
      state.items = action.payload.response.users;
      state.pagination = action.payload.response.pagination;
      state.search = action.payload.search;
      state.organizationId = action.payload.organizationId;
      state.page = action.payload.page;
      state.pageSize = action.payload.pageSize;
    },
    usersListFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    setUsersQuery: (
      state,
      action: PayloadAction<{
        search?: string;
        organizationId?: number | null;
        page?: number;
        pageSize?: number;
      }>,
    ) => {
      if (action.payload.search !== undefined) {
        state.search = action.payload.search;
      }
      if (action.payload.organizationId !== undefined) {
        state.organizationId = action.payload.organizationId;
      }
      if (action.payload.page !== undefined) {
        state.page = action.payload.page;
      }
      if (action.payload.pageSize !== undefined) {
        state.pageSize = action.payload.pageSize;
      }
    },
    resetUsersList: (state) => {
      state.items = initialState.items;
      state.pagination = initialState.pagination;
      state.search = initialState.search;
      state.organizationId = initialState.organizationId;
      state.page = initialState.page;
      state.pageSize = initialState.pageSize;
      state.loading = initialState.loading;
      state.error = initialState.error;
    },
    usersRolesListFetch: (state) => {
      state.rolesListLoading = true;
      state.rolesListError = null;
    },
    usersRolesListFetched: (state, action: PayloadAction<UserRoleItem[]>) => {
      state.rolesListLoading = false;
      state.rolesList = action.payload;
    },
    usersRolesListFetchError: (state, action: PayloadAction<string>) => {
      state.rolesListLoading = false;
      state.rolesListError = action.payload;
    },
  },
});

export const {
  usersListFetch,
  usersListFetched,
  usersListFetchError,
  setUsersQuery,
  resetUsersList,
  usersRolesListFetch,
  usersRolesListFetched,
  usersRolesListFetchError,
} = usersSlice.actions;

export const { actions: usersActions, reducer: usersReducer } = usersSlice;
export default usersReducer;
