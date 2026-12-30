import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import type { Game, NardeAction, NardeMatch, Score } from '@/features/RestGames/types';

type ThunkConfig = { state: { auth: { accessToken: string | null } } };

export type Leaderboard = {
  items: Score[];
  personal?: number | null;
  newRecord?: boolean;
  status: 'idle' | 'loading' | 'loaded' | 'error';
  request?: string;
};

export type LeaderboardResponse = {
  items: Score[];
  newRecord?: boolean;
  personal?: number | null;
};

const initialState: {
  leaders: Record<Game, Leaderboard>;
  match: NardeMatch | null;
  matchRequest: string | null;
} = {
  leaders: {
    tetris: { items: [], status: 'idle' },
    backgammon: { items: [], status: 'idle' },
    'block-blast': { items: [], status: 'idle' },
    singularity: { items: [], status: 'idle' },
    kopatel: { items: [], status: 'idle' },
    bastion: { items: [], status: 'idle' },
    hate: { items: [], status: 'idle' },
    zuma: { items: [], status: 'idle' },
  },
  match: null,
  matchRequest: null,
};

export const requestLeaderboard = createAsyncThunk<
  LeaderboardResponse,
  { game: Game; score?: number },
  ThunkConfig
>(
  'restGames/leaderboard',
  async ({ game, score }, { getState, signal, rejectWithValue }) => {
    const accessToken = getState().auth.accessToken;
    if (!accessToken) {
      return rejectWithValue('unauthenticated');
    }
    const { apiFetch } = await import('@/lib/api');
    const headers = { Authorization: `Bearer ${accessToken}` };
    const endpoint = '/spa/api/rest/leaderboard';
    if (score === undefined) {
      return apiFetch(`${endpoint}?game=${game}`, {
        headers,
        signal,
        cache: 'no-store',
        isCustomErrorHandler: true,
      });
    }
    const sanitizedScore = Math.max(0, Math.min(2_147_483_647, Math.floor(score)));
    return apiFetch(endpoint, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ game, score: sanitizedScore }),
      signal,
      isCustomErrorHandler: true,
    });
  },
);

export const requestNarde = createAsyncThunk<
  { match: NardeMatch | null },
  NardeAction | undefined,
  ThunkConfig
>(
  'restGames/narde',
  async (nardeAction, { getState, signal, rejectWithValue }) => {
    const accessToken = getState().auth.accessToken;
    if (!accessToken) {
      return rejectWithValue('unauthenticated');
    }
    const { apiFetch } = await import('@/lib/api');
    return apiFetch('/spa/api/rest/narde', {
      signal,
      cache: 'no-store',
      isCustomErrorHandler: true,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(nardeAction ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(nardeAction ? { method: 'POST', body: JSON.stringify(nardeAction) } : {}),
    });
  },
);

export const requestCampaignProgress = createAsyncThunk<
  { completed: number },
  { accountId: number; completed?: number },
  ThunkConfig
>(
  'restGames/campaignProgress',
  async ({ accountId, completed }, { getState, signal, rejectWithValue }) => {
    const accessToken = getState().auth.accessToken;
    if (!accessToken) {
      return rejectWithValue('unauthenticated');
    }
    const { apiFetch } = await import('@/lib/api');
    const headers = { Authorization: `Bearer ${accessToken}` };
    const endpoint = `/spa/api/rest/block-blast/campaign/${accountId}`;
    return completed === undefined
      ? apiFetch(endpoint, { headers, signal, cache: 'no-store', isCustomErrorHandler: true })
      : apiFetch(endpoint, {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed }),
        signal,
        keepalive: true,
        isCustomErrorHandler: true,
      });
  },
);

const restGames = createSlice({
  name: 'restGames',
  initialState,
  reducers: {},
  extraReducers: (builder) => builder
    .addCase(requestLeaderboard.pending, (state, { meta }) => {
      const board = state.leaders[meta.arg.game];
      board.status = 'loading';
      board.request = meta.requestId;
    })
    .addCase(requestLeaderboard.fulfilled, (state, { meta, payload }) => {
      const board = state.leaders[meta.arg.game];
      if (board.request === meta.requestId) {
        board.items = Array.isArray(payload.items) ? payload.items : [];
        if (payload.personal !== undefined) {
          board.personal = payload.personal;
        }
        board.newRecord = Boolean(payload.newRecord);
        board.status = 'loaded';
      }
    })
    .addCase(requestLeaderboard.rejected, (state, { meta }) => {
      const board = state.leaders[meta.arg.game];
      if (board.request === meta.requestId) {
        board.status = meta.aborted ? 'idle' : 'error';
      }
    })
    .addCase(requestNarde.pending, (state, { meta }) => {
      state.matchRequest = meta.requestId;
    })
    .addCase(requestNarde.fulfilled, (state, { meta, payload }) => {
      if (state.matchRequest === meta.requestId) {
        state.match = payload.match;
      }
    }),
});

export default restGames.reducer;
