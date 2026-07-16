import { apiFetch } from '@/lib/api';
import type { AssignedToMeResponse, MyTasksStatusFilter } from '@/types/features/myTasks';

import type { AppDispatch, RootState } from '../store';
import {
  myTasksListFetch,
  myTasksListFetched,
  myTasksListFetchError,
} from './myTasksSlice';

export interface FetchMyTasksParams {
  statusFilter?: MyTasksStatusFilter;
}

export const fetchMyTasks = (params: FetchMyTasksParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(myTasksListFetch());

      const state = getState().myTasks;
      const statusFilter = params.statusFilter ?? state.statusFilter;
      const accessToken = getState().auth.accessToken;

      const query = new URLSearchParams({
        status: statusFilter,
      });

      const responseData = await apiFetch<AssignedToMeResponse>(
        `/spa/api/kanban/assigned-to-me?${query.toString()}`,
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
