import { toast } from '@/components/Toast';
import { historyActionTitle } from '@/features/Projects/utils/historyTitle';
import { writeHistoryQuery } from '@/features/Projects/utils/projectViewPaths';
import { apiFetch } from '@/lib/api';
import { i18n } from '@/localization';
import { fetchBoardArchive } from '@/redux/projects/thunks/archive';
import { fetchProjectBoardDetail } from '@/redux/projects/thunks/boards';
import { closeTask, openTask, openTaskContextFromProject } from '@/redux/taskView/thunks/cards';
import { fetchBoardCardActivities } from '@/redux/taskView/thunks/activities';
import type {
  ProjectDetail,
  ProjectHistoryListResponse,
  ProjectHistoryUndoResponse,
} from '@/types/features/projects';
import type { AppDispatch, RootState } from '../../store';
import {
  boardViewFetched,
  historyViewClosed,
  historyViewFetch,
  historyViewFetched,
  historyViewFetchError,
  historyViewFetchMore,
  historyViewOpened,
  projectViewFetched,
} from '../slices';

export const openProjectHistory =
  (projectId: number, opts?: { skipUrl?: boolean }) => (dispatch: AppDispatch) => {
    dispatch(closeTask());
    dispatch(historyViewOpened(projectId));
    if (!opts?.skipUrl) writeHistoryQuery(true);
    void dispatch(fetchProjectHistory(projectId));
  };

export const closeProjectHistory =
  (opts?: { skipUrl?: boolean }) => (dispatch: AppDispatch) => {
    dispatch(historyViewClosed());
    if (!opts?.skipUrl) writeHistoryQuery(false);
  };

export const fetchProjectHistory = (projectId: number, opts?: { append?: boolean }) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const append = opts?.append === true;
    const accessToken = getState().auth.accessToken;
    const history = getState().projects.historyView;
    const params = new URLSearchParams();
    params.set('limit', '50');
    if (append && history.nextCursor > 0) {
      params.set('cursor', String(history.nextCursor));
    }
    if (history.userId != null) {
      params.set('userId', String(history.userId));
    }
    const title = history.titleQuery.trim();
    if (title) {
      params.set('title', title);
    }

    dispatch(append ? historyViewFetchMore() : historyViewFetch());
    try {
      const data = await apiFetch<ProjectHistoryListResponse>(
        `/spa/api/kanban/projects/${projectId}/history?${params}`,
        {
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
      dispatch(
        historyViewFetched({
          items: data.items ?? [],
          hasMore: data.hasMore,
          nextCursor: data.nextCursor ?? 0,
          append,
        }),
      );
    } catch (e: unknown) {
      const message = e instanceof Error && e.message ? e.message : 'Не удалось загрузить историю';
      dispatch(historyViewFetchError({ message }));
      throw e;
    }
  };

export const undoProjectHistory = (projectId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const accessToken = getState().auth.accessToken;

    try {
      const result = await apiFetch<ProjectHistoryUndoResponse>(
        `/spa/api/kanban/projects/${projectId}/undo`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
          isCustomErrorHandler: true,
        },
      );
      toast.success(`Отменено: ${historyActionTitle(result.action, result.entityTitle, '', result.isChild)}`);
      await refreshAfterUndo(dispatch, getState, projectId);
    } catch (e: unknown) {
      const code = e instanceof Error ? e.message : '';
      if (code === 'undo_impossible') {
        toast.warning('Отмена невозможна');
        return;
      }
      if (code === 'undo_empty') {
        toast.info('Нечего отменять');
        return;
      }
      toast.error('Ошибка запроса', { description: i18n(code || 'Неверные параметры запроса') });
    }
  };

async function refreshAfterUndo(
  dispatch: AppDispatch,
  getState: () => RootState,
  projectId: number,
) {
  const state = getState();
  const boardId = state.projects.boardView.data?.id;
  const archive = state.projects.archiveView;
  const cardId = state.taskView.card.cardId;
  const reloadCardHistory = cardId != null && state.taskView.card.activities.loaded;
  const reloadProjectHistory = state.projects.historyView.open;
  const accessToken = state.auth.accessToken;

  const archived = state.projects.view.includeArchived ? '?includeArchived=1' : '';
  const project = await apiFetch<ProjectDetail>(
    `/spa/api/kanban/projects/${projectId}${archived}`,
    {
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  dispatch(projectViewFetched(project));
  if (boardId != null) {
    const board = await dispatch(fetchProjectBoardDetail(projectId, boardId));
    dispatch(boardViewFetched(board));
  }
  if (archive.projectId === projectId && archive.boardId != null) {
    await dispatch(
      fetchBoardArchive({
        projectId,
        boardId: archive.boardId,
        page: archive.page,
        filters: archive.filters,
        orderBy: archive.orderBy,
        order: archive.order,
      }),
    );
  }
  if (cardId != null) {
    try {
      await dispatch(openTask(cardId, openTaskContextFromProject(getState())));
      if (reloadCardHistory && getState().taskView.card.cardId === cardId) {
        await dispatch(fetchBoardCardActivities(cardId));
      }
    } catch {
      dispatch(closeTask());
    }
  } else if (reloadProjectHistory) {
    await dispatch(fetchProjectHistory(projectId));
  }
}
