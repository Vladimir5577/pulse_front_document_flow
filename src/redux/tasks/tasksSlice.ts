import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  TaskListItem,
  TasksFilters,
  TasksListState,
  TasksSort,
} from '@/types/features/tasks';
import { TASKS_PAGE_SIZE } from '@/types/features/tasks';

export const EMPTY_TASKS_FILTERS: TasksFilters = {
  search: '',
  projectId: '',
  priority: '',
  authorId: '',
  assigneeId: '',
  completed: 'false',
  archived: 'false',
  kind: '',
  dueFrom: '',
  dueTo: '',
  trackedFrom: '',
  trackedTo: '',
  createdFrom: '',
  createdTo: '',
  completedFrom: '',
  completedTo: '',
  archivedFrom: '',
  archivedTo: '',
};

const initialState: TasksListState = {
  items: [],
  total: 0,
  page: 1,
  pageSize: TASKS_PAGE_SIZE,
  filters: EMPTY_TASKS_FILTERS,
  sort: { column: 'priority', order: 'desc' },
  loading: false,
  error: null,
  trackedMinutes: null,
};

const tasksSlice = createSlice({
  name: 'tasks',
  initialState,
  reducers: {
    tasksListFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    tasksListFetched: (
      state,
      action: PayloadAction<{ items: TaskListItem[]; total: number; trackedMinutes: number | null }>,
    ) => {
      state.loading = false;
      state.items = action.payload.items;
      state.total = action.payload.total;
      state.trackedMinutes = action.payload.trackedMinutes;
    },
    tasksListFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    tasksQueryChanged: (
      state,
      action: PayloadAction<{ page: number; filters: TasksFilters; sort: TasksSort }>,
    ) => {
      if (JSON.stringify(state.filters) !== JSON.stringify(action.payload.filters)) {
        state.trackedMinutes = null;
      }
      state.page = action.payload.page;
      state.filters = action.payload.filters;
      state.sort = action.payload.sort;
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
        estimateMinutes?: number | null;
        loggedMinutes?: number;
      }>,
    ) => {
      const { cardId, title, priority, dueDate, columnId, columnTitle, completedAt, estimateMinutes, loggedMinutes } =
        action.payload;
      for (const card of state.items) {
        if (card.id === cardId) {
          if (title !== undefined) card.title = title;
          if (priority !== undefined) card.priority = priority;
          if (dueDate !== undefined) card.dueDate = dueDate;
          if (columnId !== undefined) card.column.id = columnId;
          if (columnTitle !== undefined) card.column.title = columnTitle;
          if (completedAt !== undefined) card.completedAt = completedAt;
          if (estimateMinutes !== undefined) card.estimateMinutes = estimateMinutes;
          if (loggedMinutes !== undefined) card.loggedMinutes = loggedMinutes;
        }
        if (card.parentId === cardId && title !== undefined) {
          card.parentTitle = title;
        }
      }
    },
    tasksItemRemoved: (state, action: PayloadAction<number>) => {
      const next = state.items.filter(
        (card) => card.id !== action.payload && card.parentId !== action.payload,
      );
      state.total = Math.max(0, state.total - (state.items.length - next.length));
      state.items = next;
    },
  },
});

export const {
  tasksListFetch,
  tasksListFetched,
  tasksListFetchError,
  tasksQueryChanged,
  tasksCardPatched,
  tasksItemRemoved,
} = tasksSlice.actions;

export default tasksSlice.reducer;
