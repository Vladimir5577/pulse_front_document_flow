import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/config';
import { apiFetch } from '@/lib/api';
import type {
  ProjectsListOrder,
  ProjectsListOrderBy,
  ProjectsListResponse,
  ProjectsListStatus,
} from '@/types/features/projectsList';
import type { AppDispatch, RootState } from '../../store';
import {
  projectsListFetch,
  projectsListFetched,
  projectsListFetchError,
} from '../slices/list';

export interface FetchProjectsListParams {
  page?: number;
  search?: string;
  pageSize?: number;
  status?: ProjectsListStatus;
  orderBy?: ProjectsListOrderBy;
  order?: ProjectsListOrder;
}

let projectsListAbort: AbortController | null = null;

export const fetchProjectsList = (params: FetchProjectsListParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    projectsListAbort?.abort();
    const controller = new AbortController();
    projectsListAbort = controller;

    try {
      dispatch(projectsListFetch());

      const state = getState().projects.list;
      const page = params.page ?? state.page ?? DEFAULT_PAGE;
      const search = params.search ?? state.search ?? '';
      const pageSize = params.pageSize ?? state.pageSize ?? DEFAULT_PAGE_SIZE;
      const status = params.status ?? state.status ?? 'active';
      const orderBy = params.orderBy ?? state.orderBy ?? 'created_at';
      const order = params.order ?? state.order ?? 'DESC';
      const accessToken = getState().auth.accessToken;

      const query = new URLSearchParams({
        page: String(page),
        page_size: String(pageSize),
        status,
        order_by: orderBy,
        order,
      });

      if (search.trim() !== '') {
        query.set('search', search.trim());
      }

      const responseData = await apiFetch<ProjectsListResponse>(
        `/spa/api/kanban/projects?${query.toString()}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: controller.signal,
        },
      );

      dispatch(
        projectsListFetched({
          response: responseData,
          search,
          status,
          page,
          pageSize,
          orderBy,
          order,
        }),
      );

      return responseData;
    } catch (e: unknown) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        return;
      }
      if (e instanceof Error) {
        dispatch(projectsListFetchError(e.message));
      } else {
        dispatch(projectsListFetchError('An unknown error occurred'));
      }
      throw e;
    }
  };
