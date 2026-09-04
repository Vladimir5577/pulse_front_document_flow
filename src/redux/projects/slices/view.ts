import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { ProjectBoard, ProjectDetail, ProjectMember } from '@/types/features/projects';

export const projectsViewInitialState = {
  data: null as ProjectDetail | null,
  loading: false,
  error: null as string | null,
  currentBoardId: null as number | null,
  // id проекта, ответ по которому сейчас ждём. Нужен, чтобы поздний ответ
  // по уже покинутому проекту не записался поверх открытого.
  requestedId: null as number | null,
};

const projectsViewSlice = createSlice({
  name: 'projectsView',
  initialState: projectsViewInitialState,
  reducers: {
    projectViewFetch(state, action: PayloadAction<number>) {
      state.loading = true;
      state.error = null;
      state.requestedId = action.payload;
    },
    projectViewFetched(state, action: PayloadAction<ProjectDetail>) {
      state.loading = false;
      state.data = action.payload;
    },
    projectViewFetchError(state, action: PayloadAction<{ message: string }>) {
      state.loading = false;
      state.error = action.payload.message;
    },
    projectViewPatched(
      state,
      action: PayloadAction<{ name: string; description: string | null; updatedAt: string | null }>,
    ) {
      if (state.data) {
        state.data.name = action.payload.name;
        state.data.description = action.payload.description;
        state.data.updatedAt = action.payload.updatedAt;
      }
    },
    projectMembersReplaced(state, action: PayloadAction<ProjectMember[]>) {
      if (state.data) {
        state.data.members = action.payload;
      }
    },
    projectMemberRemoved(state, action: PayloadAction<number>) {
      if (state.data) {
        state.data.members = state.data.members.filter(
          (member) => member.userId !== action.payload,
        );
      }
    },
    projectMemberUpdated(state, action: PayloadAction<ProjectMember>) {
      if (!state.data) {
        return;
      }

      const index = state.data.members.findIndex(
        (member) => member.userId === action.payload.userId,
      );

      if (index !== -1) {
        state.data.members[index] = action.payload;
      }
    },
    projectBoardAdded(state, action: PayloadAction<ProjectBoard>) {
      if (state.data) {
        state.data.boards.push(action.payload);
      }
    },
    projectBoardRenamed(state, action: PayloadAction<ProjectBoard>) {
      const board = state.data?.boards.find((b) => b.id === action.payload.id);
      if (board) {
        board.title = action.payload.title;
        board.updatedAt = action.payload.updatedAt;
      }
    },
    projectBoardRemoved(state, action: PayloadAction<number>) {
      if (!state.data) {
        return;
      }
      state.data.boards = state.data.boards.filter((board) => board.id !== action.payload);
    },
    projectBoardsReplaced(state, action: PayloadAction<ProjectBoard[]>) {
      if (!state.data) return;
      state.data.boards = action.payload;
    },
    projectBoardPatched(
      state,
      action: PayloadAction<{ board: Partial<ProjectBoard> & { id: number } }>,
    ) {
      const board = state.data?.boards.find((b) => b.id === action.payload.board.id);
      if (!board) return;
      Object.assign(board, action.payload.board);
    },
    setCurrentBoardId(state, action: PayloadAction<number | null>) {
      state.currentBoardId = action.payload;
    },
    resetProjectView(state) {
      state.data = projectsViewInitialState.data;
      state.loading = projectsViewInitialState.loading;
      state.error = projectsViewInitialState.error;
      state.currentBoardId = projectsViewInitialState.currentBoardId;
      state.requestedId = projectsViewInitialState.requestedId;
    },
  },
});

export const {
  projectViewFetch,
  projectViewFetched,
  projectViewFetchError,
  projectViewPatched,
  projectMembersReplaced,
  projectMemberRemoved,
  projectMemberUpdated,
  projectBoardAdded,
  projectBoardRenamed,
  projectBoardRemoved,
  projectBoardsReplaced,
  projectBoardPatched,
  setCurrentBoardId,
  resetProjectView,
} = projectsViewSlice.actions;

export default projectsViewSlice.reducer;
