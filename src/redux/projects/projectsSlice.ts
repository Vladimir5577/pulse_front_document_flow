import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { ProjectBoard, ProjectBoardDetail, ProjectDetail, ProjectsState } from '@/types/features/projects';

const initialState: ProjectsState = {
  view: {
    data: null,
    loading: false,
    error: null,
    currentBoardId: null,
  },
  boardView: {
    data: null,
    loading: false,
    error: null,
  },
};

const projectsSlice = createSlice({
  name: 'projects',
  initialState,
  reducers: {
    projectViewFetch: (state) => {
      state.view.loading = true;
      state.view.error = null;
      state.view.currentBoardId = null;
    },
    projectViewFetched: (state, action: PayloadAction<ProjectDetail>) => {
      state.view.loading = false;
      state.view.data = action.payload;
    },
    projectViewFetchError: (state, action: PayloadAction<{ message: string }>) => {
      state.view.loading = false;
      state.view.error = action.payload.message;
    },
    projectBoardAdded: (state, action: PayloadAction<ProjectBoard>) => {
      if (state.view.data) {
        state.view.data.boards.push(action.payload);
      }
    },
    projectBoardRenamed: (state, action: PayloadAction<ProjectBoard>) => {
      const board = state.view.data?.boards.find((b) => b.id === action.payload.id);
      if (board) {
        board.title = action.payload.title;
        board.updatedAt = action.payload.updatedAt;
      }
    },
    projectBoardRemoved: (state, action: PayloadAction<number>) => {
      const deletedBoardId = action.payload;

      if (!state.view.data) {
        return;
      }

      const boards = state.view.data.boards;

      if (state.view.currentBoardId === deletedBoardId) {
        const deletedIndex = boards.findIndex((board) => board.id === deletedBoardId);
        if (deletedIndex > 0) {
          state.view.currentBoardId = boards[deletedIndex - 1].id;
        } else if (boards.length > 1) {
          state.view.currentBoardId = boards[1].id;
        } else {
          state.view.currentBoardId = null;
        }
      }

      state.view.data.boards = boards.filter((board) => board.id !== deletedBoardId);
    },
    setCurrentBoardId: (state, action: PayloadAction<number | null>) => {
      state.view.currentBoardId = action.payload;
    },
    resetProjectView: (state) => {
      state.view = initialState.view;
    },
    boardViewFetch: (state) => {
      state.boardView.loading = true;
      state.boardView.error = null;
    },
    boardViewFetched: (state, action: PayloadAction<ProjectBoardDetail>) => {
      state.boardView.loading = false;
      state.boardView.data = action.payload;
    },
    boardViewFetchError: (state, action: PayloadAction<{ message: string }>) => {
      state.boardView.loading = false;
      state.boardView.error = action.payload.message;
    },
    resetBoardView: (state) => {
      state.boardView = initialState.boardView;
    },
  },
});

export const {
  projectViewFetch,
  projectViewFetched,
  projectViewFetchError,
  projectBoardAdded,
  projectBoardRenamed,
  projectBoardRemoved,
  setCurrentBoardId,
  resetProjectView,
  boardViewFetch,
  boardViewFetched,
  boardViewFetchError,
  resetBoardView,
} = projectsSlice.actions;

export const { actions: projectsActions, reducer: projectsReducer } = projectsSlice;
export default projectsReducer;
