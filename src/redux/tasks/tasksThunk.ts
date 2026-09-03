import { apiFetch } from '@/lib/api';
import type { AssignedToMeResponse, TasksStatusFilter } from '@/types/features/tasks';
import type { AppDispatch, RootState } from '../store';
import {
  tasksListFetch,
  tasksListFetched,
  tasksListFetchError,
} from './tasksSlice';

export { closeTask, openTask } from '@/redux/taskView/thunks/cards';

export interface FetchTasksParams {
  statusFilter?: TasksStatusFilter;
}

export const fetchTasks = (params: FetchTasksParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(tasksListFetch());

      const statusFilter = params.statusFilter ?? getState().tasks.statusFilter;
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

      dispatch(tasksListFetched(responseData));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Не удалось загрузить задачи';
      dispatch(tasksListFetchError(message));
    }
  };
