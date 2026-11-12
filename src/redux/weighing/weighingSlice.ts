import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { WeighingDictionaryRecord } from '@/types/features/weighing';

import {
  deleteWeighingDictionaryItem,
  fetchWeighingDictionary,
  restoreWeighingDictionaryItem,
  saveWeighingDictionaryItem,
} from './weighingThunk';

export const WEIGHING_DICTIONARY_PAGE_SIZE = 25;

export interface WeighingDictionariesState {
  code: string | null;
  items: WeighingDictionaryRecord[];
  page: number;
  pageSize: number;
  total: number;
  search: string;
  loading: boolean;
  error: string | null;
  saving: boolean;
  /** id записи, по которой выполняется действие (удаление/восстановление). */
  actionId: number | null;
}

export interface WeighingState {
  dictionaries: WeighingDictionariesState;
}

const initialDictionariesState: WeighingDictionariesState = {
  code: null,
  items: [],
  page: 1,
  pageSize: WEIGHING_DICTIONARY_PAGE_SIZE,
  total: 0,
  search: '',
  loading: false,
  error: null,
  saving: false,
  actionId: null,
};

const initialState: WeighingState = {
  dictionaries: initialDictionariesState,
};

const weighingSlice = createSlice({
  name: 'weighing',
  initialState,
  reducers: {
    weighingDictionarySearchChanged(state, action: PayloadAction<string>) {
      state.dictionaries.search = action.payload;
      state.dictionaries.page = 1;
    },
    weighingDictionaryPageChanged(state, action: PayloadAction<number>) {
      state.dictionaries.page = Math.max(1, action.payload);
    },
    weighingDictionaryReset(state) {
      state.dictionaries = initialDictionariesState;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchWeighingDictionary.pending, (state, action) => {
        state.dictionaries.code = action.meta.arg.code;
        state.dictionaries.loading = true;
        state.dictionaries.error = null;
      })
      .addCase(fetchWeighingDictionary.fulfilled, (state, action) => {
        state.dictionaries.items = action.payload.items;
        state.dictionaries.page = action.payload.page;
        state.dictionaries.pageSize = action.payload.pageSize;
        state.dictionaries.total = action.payload.total;
        state.dictionaries.loading = false;
      })
      .addCase(fetchWeighingDictionary.rejected, (state, action) => {
        state.dictionaries.loading = false;
        state.dictionaries.items = [];
        state.dictionaries.total = 0;
        state.dictionaries.error = action.payload ?? 'Не удалось загрузить справочник';
      })
      .addCase(saveWeighingDictionaryItem.pending, (state) => {
        state.dictionaries.saving = true;
        state.dictionaries.error = null;
      })
      .addCase(saveWeighingDictionaryItem.fulfilled, (state, action) => {
        state.dictionaries.saving = false;
        const index = state.dictionaries.items.findIndex((item) => item.id === action.payload.id);
        if (index >= 0) {
          state.dictionaries.items[index] = action.payload;
        }
      })
      .addCase(saveWeighingDictionaryItem.rejected, (state, action) => {
        state.dictionaries.saving = false;
        state.dictionaries.error = action.payload ?? 'Не удалось сохранить запись';
      })
      .addCase(deleteWeighingDictionaryItem.pending, (state, action) => {
        state.dictionaries.actionId = action.meta.arg.id;
        state.dictionaries.error = null;
      })
      .addCase(deleteWeighingDictionaryItem.fulfilled, (state, action) => {
        state.dictionaries.actionId = null;
        state.dictionaries.items = state.dictionaries.items.filter((item) => item.id !== action.payload);
        state.dictionaries.total = Math.max(0, state.dictionaries.total - 1);
      })
      .addCase(deleteWeighingDictionaryItem.rejected, (state, action) => {
        state.dictionaries.actionId = null;
        state.dictionaries.error = action.payload ?? 'Не удалось удалить запись';
      })
      .addCase(restoreWeighingDictionaryItem.pending, (state, action) => {
        state.dictionaries.actionId = action.meta.arg.id;
        state.dictionaries.error = null;
      })
      .addCase(restoreWeighingDictionaryItem.fulfilled, (state, action) => {
        state.dictionaries.actionId = null;
        const item = state.dictionaries.items.find((record) => record.id === action.payload);
        if (item) {
          item.deleted = false;
        }
      })
      .addCase(restoreWeighingDictionaryItem.rejected, (state, action) => {
        state.dictionaries.actionId = null;
        state.dictionaries.error = action.payload ?? 'Не удалось восстановить запись';
      });
  },
});

export const {
  weighingDictionarySearchChanged,
  weighingDictionaryPageChanged,
  weighingDictionaryReset,
} = weighingSlice.actions;

export default weighingSlice.reducer;
