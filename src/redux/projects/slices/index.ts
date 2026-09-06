import { resetCardContext, resetCardView } from '@/redux/taskView/slices';
import { combineReducers } from '@reduxjs/toolkit';

import type { AppDispatch, RootState } from '../../store';
import projectsArchiveViewReducer, {
  archiveCardRemoved,
  archiveViewFetch,
  archiveViewFetched,
  archiveViewFetchError,
  archiveViewFiltersSet,
  archiveViewPageSet,
  archiveViewSortSet,
  resetArchiveView as resetArchiveViewAction,
} from './archiveView';
import projectsBoardViewReducer, {
  boardCardPatched,
  boardColumnAdded,
  boardColumnPatched,
  boardColumnRebalanced,
  boardColumnRemoved,
  boardDoneColumnIdSet,
  boardColumnsReplaced,
  boardItemAdded,
  boardItemRemoved,
  boardCardsByColumnReplaced,
  boardLabelsReplaced,
  boardOpenSubtasksCardIdSet,
  boardPendingTaskMenuIdSet,
  boardViewFetch,
  boardViewFetched,
  boardViewFetchError,
  boardViewFiltersChanged,
  resetBoardView as resetBoardViewAction,
} from './boardView';
import projectsListReducer, {
  projectsListFetch,
  projectsListFetched,
  projectsListFetchError,
  resetProjectsList,
  setProjectsListQuery,
} from './list';
import projectsViewReducer, {
  projectBoardAdded,
  projectBoardPatched,
  projectBoardRemoved as projectBoardRemovedAction,
  projectBoardRenamed,
  projectBoardsReplaced,
  projectMemberRemoved,
  projectMemberUpdated,
  projectMembersReplaced,
  projectViewFetch,
  projectViewFetched,
  projectViewFetchError,
  projectViewPatched,
  resetProjectView as resetProjectViewAction,
  setCurrentBoardId as setCurrentBoardIdAction,
} from './view';

type ProjectsThunk = (dispatch: AppDispatch, getState: () => RootState) => void;

function resetOpenTask(dispatch: AppDispatch) {
  dispatch(resetCardView());
  dispatch(resetCardContext());
}

/** Смена текущей доски: сброс открытой задачи и UI-состояния доски при смене id. */
export const setCurrentBoardId =
  (boardId: number | null): ProjectsThunk =>
    (dispatch, getState) => {
      if (getState().projects.view.currentBoardId !== boardId) {
        resetOpenTask(dispatch);
        dispatch(boardOpenSubtasksCardIdSet(null));
        dispatch(boardPendingTaskMenuIdSet(null));
      }
      dispatch(setCurrentBoardIdAction(boardId));
    };

/** Удаление доски из проекта: переключение currentBoardId и сброс card при необходимости. */
export const projectBoardRemoved =
  (deletedBoardId: number): ProjectsThunk =>
    (dispatch, getState) => {
      const { view } = getState().projects;
      if (!view.data) {
        return;
      }

      const boards = view.data.boards;

      if (view.currentBoardId === deletedBoardId) {
        resetOpenTask(dispatch);
        dispatch(boardOpenSubtasksCardIdSet(null));
        dispatch(boardPendingTaskMenuIdSet(null));
        const deletedIndex = boards.findIndex((board) => board.id === deletedBoardId);
        if (deletedIndex > 0) {
          dispatch(setCurrentBoardIdAction(boards[deletedIndex - 1].id));
        } else if (boards.length > 1) {
          dispatch(setCurrentBoardIdAction(boards[1].id));
        } else {
          dispatch(setCurrentBoardIdAction(null));
        }
      }

      dispatch(projectBoardRemovedAction(deletedBoardId));
    };

export const resetProjectView = (): ProjectsThunk => (dispatch) => {
  dispatch(resetProjectViewAction());
  resetOpenTask(dispatch);
};

export const resetBoardView = (): ProjectsThunk => (dispatch) => {
  dispatch(resetBoardViewAction());
  resetOpenTask(dispatch);
};

export const resetArchiveView = (): ProjectsThunk => (dispatch) => {
  dispatch(resetArchiveViewAction());
  resetOpenTask(dispatch);
};

export {
  archiveCardRemoved,
  archiveViewFetch,
  archiveViewFetched,
  archiveViewFetchError,
  archiveViewFiltersSet,
  archiveViewPageSet,
  archiveViewSortSet,
  boardCardPatched,
  boardColumnAdded,
  boardColumnPatched,
  boardColumnRebalanced,
  boardColumnRemoved,
  boardDoneColumnIdSet,
  boardColumnsReplaced,
  boardItemAdded,
  boardItemRemoved,
  boardCardsByColumnReplaced,
  boardLabelsReplaced,
  boardOpenSubtasksCardIdSet,
  boardPendingTaskMenuIdSet,
  boardViewFetch,
  boardViewFetched,
  boardViewFetchError,
  boardViewFiltersChanged,
  projectBoardAdded,
  projectBoardPatched,
  projectBoardRenamed,
  projectBoardsReplaced,
  projectMemberRemoved,
  projectMemberUpdated,
  projectMembersReplaced,
  projectViewFetch,
  projectViewFetched,
  projectViewFetchError,
  projectViewPatched,
  projectsListFetch,
  projectsListFetched,
  projectsListFetchError,
  resetProjectsList,
  setProjectsListQuery,
};

export const projectsActions = {
  archiveCardRemoved,
  archiveViewFetch,
  archiveViewFetched,
  archiveViewFetchError,
  archiveViewFiltersSet,
  archiveViewPageSet,
  archiveViewSortSet,
  boardCardPatched,
  boardColumnAdded,
  boardColumnPatched,
  boardColumnRebalanced,
  boardColumnRemoved,
  boardDoneColumnIdSet,
  boardColumnsReplaced,
  boardItemAdded,
  boardItemRemoved,
  boardCardsByColumnReplaced,
  boardLabelsReplaced,
  boardOpenSubtasksCardIdSet,
  boardPendingTaskMenuIdSet,
  boardViewFetch,
  boardViewFetched,
  boardViewFetchError,
  boardViewFiltersChanged,
  projectBoardAdded,
  projectBoardPatched,
  projectBoardRemoved,
  projectBoardRenamed,
  projectBoardsReplaced,
  projectMemberRemoved,
  projectMemberUpdated,
  projectMembersReplaced,
  projectViewFetch,
  projectViewFetched,
  projectViewFetchError,
  projectViewPatched,
  projectsListFetch,
  projectsListFetched,
  projectsListFetchError,
  resetArchiveView,
  resetBoardView,
  resetProjectView,
  resetProjectsList,
  setCurrentBoardId,
  setProjectsListQuery,
};

export const projectsReducer = combineReducers({
  list: projectsListReducer,
  archiveView: projectsArchiveViewReducer,
  view: projectsViewReducer,
  boardView: projectsBoardViewReducer,
});

export default projectsReducer;
