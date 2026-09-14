import { toast } from '@/components/Toast';
import { journalActionTitle } from '@/features/Projects/utils/journalTitle';
import { apiFetch } from '@/lib/api';
import { i18n } from '@/localization';
import { fetchBoardArchive } from '@/redux/projects/thunks/archive';
import { fetchProjectBoardDetail } from '@/redux/projects/thunks/boards';
import { closeTask, openTask, openTaskContextFromProject } from '@/redux/taskView/thunks/cards';
import type {
  ProjectDetail,
  ProjectJournalListResponse,
  ProjectJournalUndoResponse,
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

export const openProjectHistory = (projectId: number) => (dispatch: AppDispatch) => {
  dispatch(closeTask());
  dispatch(historyViewOpened(projectId));
  void dispatch(fetchProjectHistory(projectId));
};

export const closeProjectHistory = () => (dispatch: AppDispatch) => {
  dispatch(historyViewClosed());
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
      const data = await apiFetch<ProjectJournalListResponse>(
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

export const undoProjectJournal = (projectId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const accessToken = getState().auth.accessToken;

    try {
      const result = await apiFetch<ProjectJournalUndoResponse>(
        `/spa/api/kanban/projects/${projectId}/undo`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
          isCustomErrorHandler: true,
        },
      );
      toast.success(`Отменено: ${journalActionTitle(result.action, result.entityTitle)}`);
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
  const historyOpen = state.projects.historyView.open;
  const accessToken = state.auth.accessToken;

  const project = await apiFetch<ProjectDetail>(`/spa/api/kanban/projects/${projectId}`, {
    credentials: 'include',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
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
  if (historyOpen) {
    await dispatch(fetchProjectHistory(projectId));
  }
  if (cardId != null) {
    try {
      await dispatch(openTask(cardId, openTaskContextFromProject(getState())));
    } catch {
      dispatch(closeTask());
    }
  }
}
