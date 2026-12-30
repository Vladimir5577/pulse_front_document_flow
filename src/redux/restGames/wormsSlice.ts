import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import type {
  LiveSyncFrame,
  OpenRoomSummary,
  WormsOnlineAction,
  WormsOnlineMatch,
} from '@/features/RestGames/DonbassWorms/types';

type WormsThunkConfig = {
  state: {
    auth: {
      accessToken: string | null;
    };
  };
};

export interface WormsMatchResponse {
  match: WormsOnlineMatch | null;
}

export interface WormsRoomsResponse {
  rooms: OpenRoomSummary[];
}

export interface WormsSliceState {
  match: WormsOnlineMatch | null;
  pollRequestId: string | null;
  mutationRequestId: string | null;
  openRooms: OpenRoomSummary[];
  isLoadingRooms: boolean;
}

const initialState: WormsSliceState = {
  match: null,
  pollRequestId: null,
  mutationRequestId: null,
  openRooms: [],
  isLoadingRooms: false,
};

let cachedApiFetchPromise: Promise<typeof import('@/lib/api')['apiFetch']> | null = null;

function resolveApiFetch() {
  if (!cachedApiFetchPromise) {
    cachedApiFetchPromise = import('@/lib/api').then((apiModule) => apiModule.apiFetch);
  }
  return cachedApiFetchPromise;
}

export const requestWormsMatch = createAsyncThunk<
  WormsMatchResponse,
  WormsOnlineAction | void,
  WormsThunkConfig
>(
  'worms/match',
  async (wormsAction, { getState, signal, rejectWithValue }) => {
    const accessToken = getState().auth.accessToken;
    if (!accessToken) {
      return rejectWithValue('unauthenticated');
    }
    const apiFetch = await resolveApiFetch();
    const isMutation = Boolean(wormsAction);
    return apiFetch('/spa/api/rest/hate/match', {
      signal,
      isCustomErrorHandler: true,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(isMutation ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(isMutation
        ? { method: 'POST', body: JSON.stringify(wormsAction) }
        : { cache: 'no-store' }),
    });
  },
);

export const requestWormsOpenRooms = createAsyncThunk<
  WormsRoomsResponse,
  void,
  WormsThunkConfig
>(
  'worms/rooms',
  async (_unusedArg, { getState, signal, rejectWithValue }) => {
    const accessToken = getState().auth.accessToken;
    if (!accessToken) {
      return rejectWithValue('unauthenticated');
    }
    const apiFetch = await resolveApiFetch();
    return apiFetch('/spa/api/rest/hate/match/rooms', {
      signal,
      cache: 'no-store',
      isCustomErrorHandler: true,
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
  },
);

export async function publishWormsLiveSync(
  accessToken: string | null,
  roomCode: string,
  syncFrame: LiveSyncFrame,
): Promise<void> {
  if (!accessToken || !roomCode) {
    return;
  }
  try {
    const apiFetch = await resolveApiFetch();
    await apiFetch('/spa/api/rest/hate/match', {
      method: 'POST',
      isCustomErrorHandler: true,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action: 'live_sync',
        code: roomCode,
        frame: syncFrame,
      }),
    });
  } catch {
    return;
  }
}

const wormsSlice = createSlice({
  name: 'worms',
  initialState,
  reducers: {
    clearWormsMatch(state) {
      state.match = null;
      state.pollRequestId = null;
      state.mutationRequestId = null;
    },
  },
  extraReducers: (builder) => builder
    .addCase(requestWormsMatch.pending, (state, { meta }) => {
      if (meta.arg) {
        state.mutationRequestId = meta.requestId;
      } else {
        state.pollRequestId = meta.requestId;
      }
    })
    .addCase(requestWormsMatch.fulfilled, (state, { meta, payload }) => {
      if (meta.arg) {
        if (state.mutationRequestId === meta.requestId) {
          state.mutationRequestId = null;
          state.match = payload.match;
        }
        return;
      }
      if (state.pollRequestId === meta.requestId && state.mutationRequestId === null) {
        state.pollRequestId = null;
        if (!state.match || !payload.match || payload.match.version >= state.match.version) {
          state.match = payload.match;
        }
      }
    })
    .addCase(requestWormsMatch.rejected, (state, { meta }) => {
      if (meta.arg) {
        if (state.mutationRequestId === meta.requestId) {
          state.mutationRequestId = null;
        }
      } else if (state.pollRequestId === meta.requestId) {
        state.pollRequestId = null;
      }
    })
    .addCase(requestWormsOpenRooms.pending, (state) => {
      state.isLoadingRooms = true;
    })
    .addCase(requestWormsOpenRooms.fulfilled, (state, { payload }) => {
      state.isLoadingRooms = false;
      state.openRooms = Array.isArray(payload.rooms) ? payload.rooms : [];
    })
    .addCase(requestWormsOpenRooms.rejected, (state) => {
      state.isLoadingRooms = false;
    }),
});

export const { clearWormsMatch } = wormsSlice.actions;

export default wormsSlice.reducer;
