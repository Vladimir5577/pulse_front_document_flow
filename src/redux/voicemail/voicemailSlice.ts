import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  VoicemailMailbox,
  VoicemailPlay,
  VoicemailRow,
  VoicemailState,
} from '@/types/features/voicemail';

const initialState: VoicemailState = {
  items: [],
  mailboxes: [],
  total: 0,
  pages: 0,
  loading: false,
  error: null,
  saving: false,
  selectedId: null,
  selected: null,
  playedByUsers: [],
  playsMessageId: null,
  playsLoading: false,
  playsError: null,
};

const voicemailSlice = createSlice({
  name: 'voicemail',
  initialState,
  reducers: {
    voicemailListFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    voicemailListFetched: (
      state,
      action: PayloadAction<{
        items: VoicemailRow[];
        mailboxes: VoicemailMailbox[];
        total: number;
        pages: number;
      }>,
    ) => {
      state.loading = false;
      state.items = action.payload.items;
      state.mailboxes = action.payload.mailboxes;
      state.total = action.payload.total;
      state.pages = action.payload.pages;
      if (state.selectedId != null) {
        const fromList = action.payload.items.find((row) => row.id === state.selectedId);
        if (fromList) state.selected = fromList;
      }
    },
    voicemailListFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    setSelectedVoicemail: (state, action: PayloadAction<number | null>) => {
      const next = action.payload;
      state.selectedId = next;
      if (next == null) {
        state.selected = null;
        return;
      }
      const fromList = state.items.find((row) => row.id === next);
      if (fromList) {
        state.selected = fromList;
        return;
      }
      if (state.selected?.id !== next) {
        state.selected = null;
      }
    },
    voicemailPatch: (state) => {
      state.saving = true;
    },
    voicemailPatched: (state, action: PayloadAction<VoicemailRow>) => {
      state.saving = false;
      const next = action.payload;
      state.items = state.items.map((row) => (row.id === next.id ? next : row));
      if (state.selectedId === next.id) state.selected = next;
    },
    voicemailPatchError: (state) => {
      state.saving = false;
    },
    voicemailPlayed: (state, action: PayloadAction<number>) => {
      const bump = (row: VoicemailRow) => ({ ...row, playCount: (row.playCount ?? 0) + 1 });
      state.items = state.items.map((row) => (row.id === action.payload ? bump(row) : row));
      if (state.selected?.id === action.payload) state.selected = bump(state.selected);
    },
    voicemailPlaysFetch: (state, action: PayloadAction<number>) => {
      state.playsLoading = true;
      state.playsError = null;
      state.playsMessageId = action.payload;
      state.playedByUsers = [];
    },
    voicemailPlaysFetched: (
      state,
      action: PayloadAction<{ messageId: number; items: VoicemailPlay[] }>,
    ) => {
      state.playsLoading = false;
      state.playsMessageId = action.payload.messageId;
      state.playedByUsers = action.payload.items;
    },
    voicemailPlaysFetchError: (state, action: PayloadAction<string>) => {
      state.playsLoading = false;
      state.playsError = action.payload;
    },
  },
});

export const {
  voicemailListFetch,
  voicemailListFetched,
  voicemailListFetchError,
  setSelectedVoicemail,
  voicemailPatch,
  voicemailPatched,
  voicemailPatchError,
  voicemailPlayed,
  voicemailPlaysFetch,
  voicemailPlaysFetched,
  voicemailPlaysFetchError,
} = voicemailSlice.actions;

export default voicemailSlice.reducer;
