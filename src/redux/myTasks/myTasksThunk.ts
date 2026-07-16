import { apiFetch } from '@/lib/api';
import type { MyTasksCompletedFilter, MyTasksListResponse } from '@/types/features/myTasks';

import type { AppDispatch, RootState } from '../store';
import {
  myTasksListFetch,
  myTasksListFetched,
  myTasksListFetchError,
} from './myTasksSlice';

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 20;

export interface FetchMyTasksParams {
  page?: number;
  pageSize?: number;
  completedFilter?: MyTasksCompletedFilter;
}

function completedQueryValue(filter: MyTasksCompletedFilter): string | null {
  if (filter === 'open') return 'false';
  if (filter === 'done') return 'true';
  return null;
}

export const fetchMyTasks = (params: FetchMyTasksParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(myTasksListFetch());

      const state = getState().myTasks;
      const page = params.page ?? state.page ?? DEFAULT_PAGE;
      const pageSize = params.pageSize ?? state.pageSize ?? DEFAULT_PAGE_SIZE;
      const completedFilter = params.completedFilter ?? state.completedFilter;
      const accessToken = getState().auth.accessToken;

      const query = new URLSearchParams({
        page: String(page),
        page_size: String(pageSize),
      });

      const completed = completedQueryValue(completedFilter);
      if (completed !== null) {
        query.set('completed', completed);
      }

      const responseData = await apiFetch<MyTasksListResponse>(
        `/spa/api/kanban/my-tasks?${query.toString()}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(myTasksListFetched(responseData));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Не удалось загрузить задачи';
      dispatch(myTasksListFetchError(message));
    }
  };
