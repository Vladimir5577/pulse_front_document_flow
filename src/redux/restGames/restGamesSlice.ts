import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import type { Game, NardeAction, NardeMatch, Score } from '@/features/RestGames/types';

type ThunkConfig = { state: { auth: { accessToken: string | null } } };
type Leaderboard = {
  items: Score[];
  personal?: number | null;
  status: 'idle' | 'loading' | 'loaded' | 'error';
  request?: string;
};
type LeaderboardResponse = { items: Score[]; newRecord?: boolean; personal?: number | null };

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
  },
  match: null,
  matchRequest: null,
};

export const requestLeaderboard = createAsyncThunk<LeaderboardResponse,
  { game: Game; score?: number }, ThunkConfig>(
    'restGames/leaderboard',
    async ({ game, score }, { getState, signal }) => {
      // apiFetch uses the store, which imports this reducer during initialization.
      const { apiFetch } = await import('@/lib/api');
      const headers = { Authorization: `Bearer ${getState().auth.accessToken}` };
      const url = '/spa/api/rest/leaderboard';
      return score === undefined
        ? apiFetch(`${url}?game=${game}`, { headers, signal, isCustomErrorHandler: true })
        : apiFetch(url, {
          method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({ game, score }), signal, isCustomErrorHandler: true,
        });
    },
  );

export const requestNarde = createAsyncThunk<{ match: NardeMatch | null }, NardeAction | undefined, ThunkConfig>(
  'restGames/narde',
  async (action, { getState, signal }) => {
    const { apiFetch } = await import('@/lib/api');
    return apiFetch('/spa/api/rest/narde', {
      signal, isCustomErrorHandler: true,
      headers: {
        Authorization: `Bearer ${getState().auth.accessToken}`,
        ...(action ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(action ? { method: 'POST', body: JSON.stringify(action) } : {}),
    });
  },
);

export const requestCampaignProgress = createAsyncThunk<{ completed: number },
  { accountId: number; completed?: number }, ThunkConfig>(
    'restGames/campaignProgress',
    async ({ accountId, completed }, { getState, signal }) => {
      const { apiFetch } = await import('@/lib/api');
      const headers = { Authorization: `Bearer ${getState().auth.accessToken}` };
      const url = `/spa/api/rest/block-blast/campaign/${accountId}`;
      return completed === undefined
        ? apiFetch(url, { headers, signal, cache: 'no-store', isCustomErrorHandler: true })
        : apiFetch(url, {
          method: 'PUT', headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({ completed }), signal, keepalive: true, isCustomErrorHandler: true,
        });
    },
  );

const restGames = createSlice({
  name: 'restGames',
  initialState,
  reducers: {},
  extraReducers: builder => builder
    .addCase(requestLeaderboard.pending, (state, { meta }) => {
      const board = state.leaders[meta.arg.game];
      board.status = 'loading';
      board.request = meta.requestId;
    })
    .addCase(requestLeaderboard.fulfilled, (state, { meta, payload }) => {
      const board = state.leaders[meta.arg.game];
      if (board.request === meta.requestId) {
        board.items = payload.items;
        board.personal = payload.personal;
        board.status = 'loaded';
      }
    })
    .addCase(requestLeaderboard.rejected, (state, { meta }) => {
      const board = state.leaders[meta.arg.game];
      if (board.request === meta.requestId) board.status = meta.aborted ? 'idle' : 'error';
    })
    .addCase(requestNarde.pending, (state, { meta }) => {
      state.matchRequest = meta.requestId;
    })
    .addCase(requestNarde.fulfilled, (state, { meta, payload }) => {
      if (state.matchRequest === meta.requestId) state.match = payload.match;
    }),
});

export default restGames.reducer;
