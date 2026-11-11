import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { apiFetch } from '@/lib/api';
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
  },
  match: null,
  matchRequest: null,
};

export const requestLeaderboard = createAsyncThunk<LeaderboardResponse,
  { game: Game; score?: number }, ThunkConfig>(
    'restGames/leaderboard',
    ({ game, score }, { getState, signal }) => {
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
  (action, { getState, signal }) => apiFetch('/spa/api/rest/narde', {
    signal, isCustomErrorHandler: true,
    headers: {
      Authorization: `Bearer ${getState().auth.accessToken}`,
      ...(action ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(action ? { method: 'POST', body: JSON.stringify(action) } : {}),
  }),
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
