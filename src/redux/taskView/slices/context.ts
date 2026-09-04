import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { BoardCardLabel, BoardColumn, ProjectMember } from '@/types/features/projects';
import type { TaskViewContextState } from '@/types/features/taskView';

const initialState: TaskViewContextState = {
  projectId: null,
  memberRole: null,
  members: [],
  columns: [],
  labels: [],
  doneColumnId: null,
};

const taskContextSlice = createSlice({
  name: 'taskViewContext',
  initialState,
  reducers: {
    cardContextOpened(
      state,
      action: PayloadAction<{
        projectId: number;
        memberRole: string;
        members: ProjectMember[];
        columns: BoardColumn[];
        labels: BoardCardLabel[];
        doneColumnId: number | null;
      }>,
    ) {
      state.projectId = action.payload.projectId;
      state.memberRole = action.payload.memberRole;
      state.members = action.payload.members;
      state.columns = action.payload.columns;
      state.labels = action.payload.labels;
      state.doneColumnId = action.payload.doneColumnId;
    },
    cardContextMembersReplaced(state, action: PayloadAction<ProjectMember[]>) {
      state.members = action.payload;
    },
    resetCardContext() {
      return initialState;
    },
  },
});

export const { cardContextOpened, cardContextMembersReplaced, resetCardContext } =
  taskContextSlice.actions;

export default taskContextSlice.reducer;
