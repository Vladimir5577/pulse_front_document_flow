import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import type {
  BastionCampaignProgress,
  BastionMatchAction,
  BastionOnlineMatch,
} from '@/features/RestGames/Bastion/types';

type BastionThunkConfig = {
  state: {
    auth: {
      accessToken: string | null;
    };
  };
};

export type BastionCampaignStatus = 'idle' | 'loading' | 'loaded' | 'error';

export interface BastionCampaignRequest {
  accountId: number;
  completed?: number;
  level?: number;
  stars?: number;
}

export interface BastionMatchResponse {
  match: BastionOnlineMatch | null;
}

export interface BastionState {
  match: BastionOnlineMatch | null;
  matchRequest: string | null;
  campaign: BastionCampaignProgress;
  campaignStatus: BastionCampaignStatus;
  campaignRequest: string | null;
}

const initialState: BastionState = {
  match: null,
  matchRequest: null,
  campaign: {
    completed: 0,
    stars: {},
  },
  campaignStatus: 'idle',
  campaignRequest: null,
};

export const requestBastionMatch = createAsyncThunk<
  BastionMatchResponse,
  BastionMatchAction | void,
  BastionThunkConfig
>(
  'bastion/match',
  async (action, { getState, signal }) => {
    const { apiFetch } = await import('@/lib/api');
    const accessToken = getState().auth.accessToken;
    const isMutationAction = Boolean(action);
    return apiFetch('/spa/api/rest/bastion/match', {
      signal,
      isCustomErrorHandler: true,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(isMutationAction ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(isMutationAction
        ? { method: 'POST', body: JSON.stringify(action) }
        : { cache: 'no-store' }),
    });
  },
);

export const requestBastionCampaign = createAsyncThunk<
  BastionCampaignProgress,
  BastionCampaignRequest,
  BastionThunkConfig
>(
  'bastion/campaign',
  async ({ accountId, completed, level, stars }, { getState, signal }) => {
    const { apiFetch } = await import('@/lib/api');
    const accessToken = getState().auth.accessToken;
    const headers = { Authorization: `Bearer ${accessToken}` };
    const endpoint = `/spa/api/rest/bastion/campaign/${accountId}`;
    const hasUpdatePayload = completed !== undefined || level !== undefined || stars !== undefined;

    if (!hasUpdatePayload) {
      return apiFetch(endpoint, {
        headers,
        signal,
        cache: 'no-store',
        isCustomErrorHandler: true,
      });
    }

    const requestBody: { completed?: number; level?: number; stars?: number } = {};
    if (completed !== undefined) {
      requestBody.completed = completed;
    }
    if (level !== undefined) {
      requestBody.level = level;
    }
    if (stars !== undefined) {
      requestBody.stars = stars;
    }

    return apiFetch(endpoint, {
      method: 'PUT',
      headers: {
        ...headers,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
      signal,
      keepalive: true,
      isCustomErrorHandler: true,
    });
  },
);

const bastionSlice = createSlice({
  name: 'bastion',
  initialState,
  reducers: {
    clearBastionMatch(state) {
      state.match = null;
      state.matchRequest = null;
    },
  },
  extraReducers: (builder) => builder
    .addCase(requestBastionMatch.pending, (state, { meta }) => {
      state.matchRequest = meta.requestId;
    })
    .addCase(requestBastionMatch.fulfilled, (state, { meta, payload }) => {
      if (state.matchRequest === meta.requestId) {
        state.match = payload.match;
      }
    })
    .addCase(requestBastionCampaign.pending, (state, { meta }) => {
      state.campaignStatus = 'loading';
      state.campaignRequest = meta.requestId;
    })
    .addCase(requestBastionCampaign.fulfilled, (state, { meta, payload }) => {
      if (state.campaignRequest === meta.requestId) {
        state.campaign = {
          completed: Number.isFinite(payload.completed) ? payload.completed : 0,
          stars:
            payload.stars && typeof payload.stars === 'object' && !Array.isArray(payload.stars)
              ? payload.stars
              : {},
        };
        state.campaignStatus = 'loaded';
      }
    })
    .addCase(requestBastionCampaign.rejected, (state, { meta }) => {
      if (state.campaignRequest === meta.requestId) {
        state.campaignStatus = meta.aborted ? 'idle' : 'error';
      }
    }),
});

export const { clearBastionMatch } = bastionSlice.actions;

export default bastionSlice.reducer;
