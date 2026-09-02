import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  AssignedToMeResponse,
  MyTasksState,
  MyTasksStatusFilter,
} from '@/types/features/myTasks';

const initialState: MyTasksState = {
  assignedCards: [],
  assignedSubtasks: [],
  statusFilter: 'open',
  loading: false,
  error: null,
};

const myTasksSlice = createSlice({
  name: 'myTasks',
  initialState,
  reducers: {
    myTasksListFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    myTasksListFetched: (state, action: PayloadAction<AssignedToMeResponse>) => {
      state.loading = false;
      state.assignedCards = action.payload.assignedCards ?? [];
      state.assignedSubtasks = action.payload.assignedSubtasks ?? [];
    },
    myTasksListFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    myTasksStatusFilterChanged: (state, action: PayloadAction<MyTasksStatusFilter>) => {
      state.statusFilter = action.payload;
    },
    myTasksCardPatched: (
      state,
      action: PayloadAction<{
        cardId: number;
        title: string;
        priority: string | null;
        dueDate: string | null;
        columnId: number;
        columnTitle: string;
        completedAt: string | null;
      }>,
    ) => {
      const { cardId, title, priority, dueDate, columnId, columnTitle, completedAt } =
        action.payload;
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

      for (const project of state.assignedCards) {
        for (const board of project.boards ?? []) {
          const columns = board.columns ?? [];
          for (const column of columns) {
            const card = (column.cards ?? []).find((item) => item.id === cardId);
            if (!card) continue;

            card.title = title;
            card.priority = priority;
            card.dueDate = dueDate;

            if (column.id !== columnId) {
              column.cards = column.cards.filter((item) => item.id !== cardId);
              let target = columns.find((item) => item.id === columnId);
              if (!target) {
                target = { id: columnId, title: columnTitle, cards: [] };
                columns.push(target);
              }
              target.title = columnTitle;
              target.cards.push(card);
            }
            break;
          }
        }
      }

      for (const subtask of state.assignedSubtasks) {
        if (subtask.card.id !== cardId) continue;
        subtask.card.title = title;
        subtask.column.id = columnId;
        subtask.column.title = columnTitle;
      }
    },
    myTasksItemRemoved: (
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
    myTasksReset: () => initialState,
  },
});

export const {
  myTasksListFetch,
  myTasksListFetched,
  myTasksListFetchError,
  myTasksStatusFilterChanged,
  myTasksCardPatched,
  myTasksItemRemoved,
  myTasksReset,
} = myTasksSlice.actions;

export default myTasksSlice.reducer;
