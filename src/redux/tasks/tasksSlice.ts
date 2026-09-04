import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  AssignedToMeResponse,
  TasksListState,
  TasksStatusFilter,
} from '@/types/features/tasks';

const initialState: TasksListState = {
  assignedCards: [],
  assignedSubtasks: [],
  statusFilter: 'open',
  loading: false,
  error: null,
};

const tasksSlice = createSlice({
  name: 'tasks',
  initialState,
  reducers: {
    tasksListFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    tasksListFetched: (state, action: PayloadAction<AssignedToMeResponse>) => {
      state.loading = false;
      state.assignedCards = action.payload.assignedCards ?? [];
      state.assignedSubtasks = action.payload.assignedSubtasks ?? [];
    },
    tasksListFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    tasksStatusFilterChanged: (state, action: PayloadAction<TasksStatusFilter>) => {
      state.statusFilter = action.payload;
    },
    tasksCardPatched: (
      state,
      action: PayloadAction<{
        cardId: number;
        title?: string;
        priority?: string | null;
        dueDate?: string | null;
        columnId?: number;
        columnTitle?: string;
        completedAt?: string | null;
      }>,
    ) => {
      const { cardId, title, priority, dueDate, columnId, columnTitle, completedAt } =
        action.payload;
      if (completedAt !== undefined) {
        const isCompleted = completedAt != null;
        if (
          (state.statusFilter === 'open' && isCompleted) ||
          (state.statusFilter === 'closed' && !isCompleted)
        ) {
          for (const project of state.assignedCards) {
            for (const board of project.boards ?? []) {
              for (const column of board.columns ?? []) {
                column.cards = (column.cards ?? []).filter((card) => card.id !== cardId);
              }
            }
          }
          return;
        }
      }

      for (const project of state.assignedCards) {
        for (const board of project.boards ?? []) {
          const columns = board.columns ?? [];
          for (const column of columns) {
            const card = (column.cards ?? []).find((item) => item.id === cardId);
            if (!card) continue;

            if (title !== undefined) card.title = title;
            if (priority !== undefined) card.priority = priority;
            if (dueDate !== undefined) card.dueDate = dueDate;

            if (columnId !== undefined && column.id !== columnId) {
              column.cards = column.cards.filter((item) => item.id !== cardId);
              let target = columns.find((item) => item.id === columnId);
              if (!target) {
                target = { id: columnId, title: columnTitle ?? '', cards: [] };
                columns.push(target);
              }
              if (columnTitle !== undefined) target.title = columnTitle;
              target.cards.push(card);
            }
            break;
          }
        }
      }

      for (const subtask of state.assignedSubtasks) {
        if (subtask.card.id !== cardId) continue;
        if (title !== undefined) subtask.card.title = title;
        if (columnId !== undefined) subtask.column.id = columnId;
        if (columnTitle !== undefined) subtask.column.title = columnTitle;
      }
    },
    tasksItemRemoved: (
      state,
      action: PayloadAction<{ kind: 'card' | 'subtask'; id: number }>,
    ) => {
      if (action.payload.kind === 'subtask') {
        state.assignedSubtasks = state.assignedSubtasks.filter(
          (item) => item.id !== action.payload.id,
        );
        return;
      }
      for (const project of state.assignedCards) {
        for (const board of project.boards ?? []) {
          for (const column of board.columns ?? []) {
            column.cards = (column.cards ?? []).filter((card) => card.id !== action.payload.id);
          }
        }
      }
    },
  },
});

export const {
  tasksListFetch,
  tasksListFetched,
  tasksListFetchError,
  tasksStatusFilterChanged,
  tasksCardPatched,
  tasksItemRemoved,
} = tasksSlice.actions;

export default tasksSlice.reducer;
