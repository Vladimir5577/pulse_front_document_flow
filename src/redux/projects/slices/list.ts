import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/config';
import type {
  ProjectsListOrder,
  ProjectsListOrderBy,
  ProjectsListResponse,
  ProjectsListState,
  ProjectsListStatus,
} from '@/types/features/projectsList';

export const projectsListInitialState: ProjectsListState = {
  items: [],
  pagination: null,
  search: '',
  status: 'active',
  page: DEFAULT_PAGE,
  pageSize: DEFAULT_PAGE_SIZE,
  orderBy: 'created_at',
  order: 'DESC',
  loading: false,
  error: null,
};

export type ProjectsListFetchedPayload = {
  response: ProjectsListResponse;
  search: string;
  status: ProjectsListStatus;
  page: number;
  pageSize: number;
  orderBy: ProjectsListOrderBy;
  order: ProjectsListOrder;
};

export type ProjectsListQueryPayload = {
  search?: string;
  status?: ProjectsListStatus;
  page?: number;
  pageSize?: number;
  orderBy?: ProjectsListOrderBy;
  order?: ProjectsListOrder;
};

const projectsListSlice = createSlice({
  name: 'projectsList',
  initialState: projectsListInitialState,
  reducers: {
    projectsListFetch(state) {
      state.loading = true;
      state.error = null;
    },

    projectsListFetched(state, action: PayloadAction<ProjectsListFetchedPayload>) {
      state.loading = false;
      state.items = action.payload.response.projects;
      state.pagination = action.payload.response.pagination;
      state.search = action.payload.search;
      state.status = action.payload.status;
      state.page = action.payload.page;
      state.pageSize = action.payload.pageSize;
      state.orderBy = action.payload.orderBy;
      state.order = action.payload.order;
    },

    projectsListFetchError(state, action: PayloadAction<string>) {
      state.loading = false;
      state.error = action.payload;
    },

    setProjectsListQuery(state, action: PayloadAction<ProjectsListQueryPayload>) {
      if (action.payload.search !== undefined) {
        state.search = action.payload.search;
      }
      if (action.payload.status !== undefined) {
        state.status = action.payload.status;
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

    resetProjectsList(state) {
      state.items = projectsListInitialState.items;
      state.pagination = projectsListInitialState.pagination;
      state.search = projectsListInitialState.search;
      state.status = projectsListInitialState.status;
      state.page = projectsListInitialState.page;
      state.pageSize = projectsListInitialState.pageSize;
      state.orderBy = projectsListInitialState.orderBy;
      state.order = projectsListInitialState.order;
      state.loading = projectsListInitialState.loading;
      state.error = projectsListInitialState.error;
    },
  },
});

export const {
  projectsListFetch,
  projectsListFetched,
  projectsListFetchError,
  setProjectsListQuery,
  resetProjectsList,
} = projectsListSlice.actions;

export default projectsListSlice.reducer;
