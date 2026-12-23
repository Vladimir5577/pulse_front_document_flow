import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/config';
import type {
  UserDetail,
  UserRoleItem,
  UsersListResponse,
  UsersOrder,
  UsersOrderBy,
  UsersState,
} from '@/types/features/users';

const initialState: UsersState = {
  items: [],
  pagination: null,
  search: '',
  organizationId: null,
  roleId: null,
  page: DEFAULT_PAGE,
  pageSize: DEFAULT_PAGE_SIZE,
  orderBy: 'lastname',
  order: 'ASC',
  loading: false,
  error: null,
  rolesList: [],
  rolesListLoading: false,
  rolesListError: null,
  view: {
    data: null,
    loading: false,
    error: null,
  },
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
        roleId: number | null;
        page: number;
        pageSize: number;
        orderBy: UsersOrderBy;
        order: UsersOrder;
      }>,
    ) => {
      state.loading = false;
      state.items = action.payload.response.users;
      state.pagination = action.payload.response.pagination;
      state.search = action.payload.search;
      state.organizationId = action.payload.organizationId;
      state.roleId = action.payload.roleId;
      state.page = action.payload.page;
      state.pageSize = action.payload.pageSize;
      state.orderBy = action.payload.orderBy;
      state.order = action.payload.order;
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
        roleId?: number | null;
        page?: number;
        pageSize?: number;
        orderBy?: UsersOrderBy;
        order?: UsersOrder;
      }>,
    ) => {
      if (action.payload.search !== undefined) {
        state.search = action.payload.search;
      }
      if (action.payload.organizationId !== undefined) {
        state.organizationId = action.payload.organizationId;
      }
      if (action.payload.roleId !== undefined) {
        state.roleId = action.payload.roleId;
      }
      if (action.payload.page !== undefined) {
        state.page = action.payload.page;
      }
      if (action.payload.pageSize !== undefined) {
        state.pageSize = action.payload.pageSize;
      }
      if (action.payload.orderBy !== undefined) {
        state.orderBy = action.payload.orderBy;
      }
      if (action.payload.order !== undefined) {
        state.order = action.payload.order;
      }
    },
    resetUsersList: (state) => {
      state.items = initialState.items;
      state.pagination = initialState.pagination;
      state.search = initialState.search;
      state.organizationId = initialState.organizationId;
      state.roleId = initialState.roleId;
      state.page = initialState.page;
      state.pageSize = initialState.pageSize;
      state.orderBy = initialState.orderBy;
      state.order = initialState.order;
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
    userViewFetch: (state) => {
      state.view.loading = true;
      state.view.error = null;
    },
    userViewFetched: (state, action: PayloadAction<UserDetail>) => {
      state.view.loading = false;
      state.view.data = action.payload;
    },
    userViewFetchError: (state, action: PayloadAction<string>) => {
      state.view.loading = false;
      state.view.error = action.payload;
    },
    resetUserView: (state) => {
      state.view = initialState.view;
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
  userViewFetch,
  userViewFetched,
  userViewFetchError,
  resetUserView,
} = usersSlice.actions;

export const { actions: usersActions, reducer: usersReducer } = usersSlice;
export default usersReducer;
