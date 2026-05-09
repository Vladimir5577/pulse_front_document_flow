import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { KanbanColumnItem, KanbanState, KanbanTaskItem } from '@/types/global';

const initialState: KanbanState = {
  columns: [
    { id: 1, color: 'bg-red-300', title: 'Ожидает исполнения' },
    { id: 2, color: 'bg-blue-300', title: 'В работе' },
  ],
  tasks: [{
    id: 'task-1',
    title: 'Делать канбан доску. Сделать единый скрол для всех столбцов и нормально реализовать перетаскивание.',
    columnId: 1
  }, {
    id: 'task-2',
    title: 'Разобраться с аналитикой. Как подключить на бекенде, смотреть примеры /spa/me.',
    columnId: 1
  }, {
    id: 'task-3',
    title: 'Дамп базы с dev восстановить локально.',
    columnId: 2
  }],
};

const kanbanSlice = createSlice({
  name: 'kanban',
  initialState,
  reducers: {
    setColumns: (state, action: PayloadAction<KanbanColumnItem[]>) => {
      state.columns = action.payload;
    },
    addColumn: (state, action: PayloadAction<KanbanColumnItem>) => {
      state.columns.push(action.payload);
    },
    setTasks: (state, action: PayloadAction<KanbanTaskItem[]>) => {
      state.tasks = action.payload;
    },
    addTask: (state, action: PayloadAction<KanbanTaskItem>) => {
      state.tasks.push(action.payload);
    },
    removeTask: (state, action: PayloadAction<string>) => {
      state.tasks = state.tasks.filter((task) => task.id !== action.payload);
    },
    updateTask: (state, action: PayloadAction<KanbanTaskItem>) => {
      state.tasks = state.tasks.map((task) =>
        task.id === action.payload.id ? action.payload : task,
      );
    },
  },
});

export const { setColumns, addColumn, setTasks, addTask, removeTask, updateTask } = kanbanSlice.actions;

export const { actions: kanbanActions, reducer: kanbanReducer } = kanbanSlice;
export default kanbanReducer;
