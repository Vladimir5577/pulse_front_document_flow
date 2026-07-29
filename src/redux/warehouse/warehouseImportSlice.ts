import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { WarehouseImportReport, WarehouseImportState } from '@/types/features/warehouse';

const initialState: WarehouseImportState = {
  report: null,
  submitting: false,
  error: null,
};

const warehouseImportSlice = createSlice({
  name: 'warehouseImport',
  initialState,
  reducers: {
    warehouseImportStart: (state) => {
      state.submitting = true;
      state.error = null;
    },
    warehouseImportFinished: (state, action: PayloadAction<WarehouseImportReport>) => {
      state.submitting = false;
      state.report = action.payload;
    },
    warehouseImportError: (state, action: PayloadAction<string>) => {
      state.submitting = false;
      state.error = action.payload;
    },
  },
});

export const { warehouseImportStart, warehouseImportFinished, warehouseImportError } =
  warehouseImportSlice.actions;

export default warehouseImportSlice.reducer;
