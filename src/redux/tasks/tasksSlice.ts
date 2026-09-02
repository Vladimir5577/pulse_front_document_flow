import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { BoardCardLabel, BoardColumn, ProjectMember } from '@/types/features/projects';
import type { TasksState } from '@/types/features/tasks';

const initialState: TasksState = {
  projectId: null,
  memberRole: null,
  members: [],
  columns: [],
  labels: [],
  doneColumnId: null,
};

const tasksSlice = createSlice({
  name: 'tasks',
  initialState,
  reducers: {
    tasksOpened(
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
    tasksMembersReplaced(state, action: PayloadAction<ProjectMember[]>) {
      state.members = action.payload;
    },
    resetTasks() {
      return initialState;
    },
  },
});

export const { tasksOpened, tasksMembersReplaced, resetTasks } = tasksSlice.actions;

export default tasksSlice.reducer;
