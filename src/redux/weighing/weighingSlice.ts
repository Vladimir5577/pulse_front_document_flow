import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  WeighingDictionaryRecord,
  WeighingMeasurementRecord,
  WeighingPass,
  WeighingPhoto,
  WeighingSession,
} from '@/types/features/weighing';

import {
  cancelWeighingSession,
  closeWeighingSession,
  createFlowWeighingSession,
  createWeighingPass,
  createWeighingSession,
  deleteWeighingDictionaryItem,
  fetchWeighingDictionary,
  fetchWeighingPasses,
  fetchWeighingSessionDetail,
  fetchWeighingSessions,
  restoreWeighingDictionaryItem,
  saveWeighingDictionaryItem,
  setWeighingPassEnabled,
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
  sessions: WeighingSessionsState;
  passes: WeighingPassesState;
}

export interface WeighingPassesState {
  items: WeighingPass[];
  total: number;
  loading: boolean;
  saving: boolean;
  error: string | null;
}

export interface WeighingSessionsState {
  status: string;
  items: WeighingSession[];
  total: number;
  loading: boolean;
  saving: boolean;
  error: string | null;
  detail: WeighingSession | null;
  measurements: WeighingMeasurementRecord[];
  photos: WeighingPhoto[];
  detailLoading: boolean;
  detailError: string | null;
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
  sessions: {
    status: 'open',
    items: [],
    total: 0,
    loading: false,
    saving: false,
    error: null,
    detail: null,
    measurements: [],
    photos: [],
    detailLoading: false,
    detailError: null,
  },
  passes: {
    items: [],
    total: 0,
    loading: false,
    saving: false,
    error: null,
  },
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
      })
      .addCase(fetchWeighingSessions.pending, (state) => {
        state.sessions.loading = true;
        state.sessions.error = null;
      })
      .addCase(fetchWeighingSessions.fulfilled, (state, action) => {
        state.sessions.loading = false;
        state.sessions.items = action.payload.items;
        state.sessions.total = action.payload.total;
      })
      .addCase(fetchWeighingSessions.rejected, (state, action) => {
        state.sessions.loading = false;
        state.sessions.items = [];
        state.sessions.total = 0;
        state.sessions.error = action.payload ?? 'Не удалось загрузить журнал рейсов';
      })
      .addCase(fetchWeighingSessionDetail.pending, (state) => {
        state.sessions.detailLoading = true;
        state.sessions.detailError = null;
        state.sessions.detail = null;
        state.sessions.measurements = [];
        state.sessions.photos = [];
      })
      .addCase(fetchWeighingSessionDetail.fulfilled, (state, action) => {
        state.sessions.detailLoading = false;
        state.sessions.detail = action.payload.session;
        state.sessions.measurements = action.payload.measurements;
        state.sessions.photos = action.payload.photos;
      })
      .addCase(fetchWeighingSessionDetail.rejected, (state, action) => {
        state.sessions.detailLoading = false;
        state.sessions.photos = [];
        state.sessions.detailError = action.payload ?? 'Не удалось загрузить карточку рейса';
      })
      .addCase(createWeighingSession.pending, (state) => {
        state.sessions.saving = true;
        state.sessions.error = null;
      })
      .addCase(createWeighingSession.fulfilled, (state, action) => {
        state.sessions.saving = false;
        if (state.sessions.items.some((item) => item.id === action.payload.id)) {
          return;
        }
        state.sessions.items = [action.payload, ...state.sessions.items];
        state.sessions.total += 1;
      })
      .addCase(createWeighingSession.rejected, (state, action) => {
        state.sessions.saving = false;
        state.sessions.error = action.payload ?? 'Не удалось сохранить взвешивание';
      })
      .addCase(createFlowWeighingSession.pending, (state) => {
        state.sessions.saving = true;
        state.sessions.error = null;
      })
      .addCase(createFlowWeighingSession.fulfilled, (state) => {
        state.sessions.saving = false;
      })
      .addCase(createFlowWeighingSession.rejected, (state, action) => {
        state.sessions.saving = false;
        state.sessions.error = action.payload ?? 'Не удалось сохранить поточное взвешивание';
      })
      .addCase(closeWeighingSession.pending, (state) => {
        state.sessions.saving = true;
        state.sessions.error = null;
      })
      .addCase(closeWeighingSession.fulfilled, (state, action) => {
        state.sessions.saving = false;
        state.sessions.items = state.sessions.items
          .filter((item) => !(state.sessions.status === 'open' && item.id === action.payload.id))
          .map((item) => (item.id === action.payload.id ? action.payload : item));
      })
      .addCase(closeWeighingSession.rejected, (state, action) => {
        state.sessions.saving = false;
        state.sessions.error = action.payload ?? 'Не удалось закрыть взвешивание';
      })
      .addCase(cancelWeighingSession.pending, (state) => {
        state.sessions.saving = true;
        state.sessions.error = null;
      })
      .addCase(cancelWeighingSession.fulfilled, (state, action) => {
        state.sessions.saving = false;
        if (state.sessions.status === 'open') {
          state.sessions.items = state.sessions.items.filter((item) => item.id !== action.payload);
          state.sessions.total = Math.max(0, state.sessions.total - 1);
        }
      })
      .addCase(cancelWeighingSession.rejected, (state, action) => {
        state.sessions.saving = false;
        state.sessions.error = action.payload ?? 'Не удалось отменить взвешивание';
      })
      .addCase(fetchWeighingPasses.pending, (state) => {
        state.passes.loading = true;
        state.passes.error = null;
      })
      .addCase(fetchWeighingPasses.fulfilled, (state, action) => {
        state.passes.loading = false;
        state.passes.items = action.payload.items;
        state.passes.total = action.payload.total;
      })
      .addCase(fetchWeighingPasses.rejected, (state, action) => {
        state.passes.loading = false;
        state.passes.items = [];
        state.passes.total = 0;
        state.passes.error = action.payload ?? 'Не удалось загрузить пропуска';
      })
      .addCase(createWeighingPass.pending, (state) => {
        state.passes.saving = true;
        state.passes.error = null;
      })
      .addCase(createWeighingPass.fulfilled, (state, action) => {
        state.passes.saving = false;
        state.passes.items = [action.payload, ...state.passes.items];
        state.passes.total += 1;
      })
      .addCase(createWeighingPass.rejected, (state, action) => {
        state.passes.saving = false;
        state.passes.error = action.payload ?? 'Не удалось создать пропуск';
      })
      .addCase(setWeighingPassEnabled.pending, (state) => {
        state.passes.saving = true;
        state.passes.error = null;
      })
      .addCase(setWeighingPassEnabled.fulfilled, (state, action) => {
        state.passes.saving = false;
        const index = state.passes.items.findIndex((item) => item.id === action.payload.id);
        if (index >= 0) {
          state.passes.items[index] = action.payload;
        }
      })
      .addCase(setWeighingPassEnabled.rejected, (state, action) => {
        state.passes.saving = false;
        state.passes.error = action.payload ?? 'Не удалось изменить пропуск';
      });
  },
});

export const {
  weighingDictionarySearchChanged,
  weighingDictionaryPageChanged,
  weighingDictionaryReset,
} = weighingSlice.actions;

export default weighingSlice.reducer;
