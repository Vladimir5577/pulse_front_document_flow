import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { TaskViewActiveTab } from '@/types/features/taskView';

const rightsDeniedModalOpenSlice = createSlice({
  name: 'taskViewRightsDeniedModalOpen',
  initialState: false,
  reducers: {
    setRightsDeniedModalOpen: (_state, action: PayloadAction<boolean>) => action.payload,
  },
});

const activeTabSlice = createSlice({
  name: 'taskViewActiveTab',
  initialState: 'comments' as TaskViewActiveTab,
  reducers: {
    setTaskViewActiveTab: (_state, action: PayloadAction<TaskViewActiveTab>) => action.payload,
  },
});

export const { setRightsDeniedModalOpen } = rightsDeniedModalOpenSlice.actions;
export const { setTaskViewActiveTab } = activeTabSlice.actions;

export const rightsDeniedModalOpenReducer = rightsDeniedModalOpenSlice.reducer;
export const activeTabReducer = activeTabSlice.reducer;
