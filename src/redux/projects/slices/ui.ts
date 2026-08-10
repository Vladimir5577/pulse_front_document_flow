import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { EditDialogActiveTab } from '@/types/features/projects';

const rightsDeniedModalOpenSlice = createSlice({
  name: 'projectsRightsDeniedModalOpen',
  initialState: false,
  reducers: {
    setRightsDeniedModalOpen: (_state, action: PayloadAction<boolean>) => action.payload,
  },
});

const editDialogActiveTabSlice = createSlice({
  name: 'projectsEditDialogActiveTab',
  initialState: 'comments' as EditDialogActiveTab,
  reducers: {
    setEditDialogActiveTab: (_state, action: PayloadAction<EditDialogActiveTab>) =>
      action.payload,
  },
});

export const { setRightsDeniedModalOpen } = rightsDeniedModalOpenSlice.actions;
export const { setEditDialogActiveTab } = editDialogActiveTabSlice.actions;

export const rightsDeniedModalOpenReducer = rightsDeniedModalOpenSlice.reducer;
export const editDialogActiveTabReducer = editDialogActiveTabSlice.reducer;
