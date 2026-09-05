import { apiFetch } from '@/lib/api';
import { createLatestRequest, isAbortError } from '@/redux/lib/latestRequest';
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

const latestTasksList = createLatestRequest();

export const fetchTasks = (params: FetchTasksParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const signal = latestTasksList.next();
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
          signal,
        },
      );

      if (!latestTasksList.isCurrent(signal)) return;
      dispatch(tasksListFetched(responseData));
    } catch (error) {
      if (isAbortError(error)) return;
      // Ошибка устаревшего запроса не должна гасить loading нового.
      if (!latestTasksList.isCurrent(signal)) return;
      const message = error instanceof Error ? error.message : 'Не удалось загрузить задачи';
      dispatch(tasksListFetchError(message));
    }
  };
