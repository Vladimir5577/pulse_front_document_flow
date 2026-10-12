import type { AppDispatch, RootState } from '../store';
import { userFetch, userFetched, setTokens, userFetchError, clearUser } from './authSlice';
import { disablePushSubscription } from '@/features/Notifications/utils/pushUtils';
import { apiFetch } from '@/lib/api';
import { readPersistedTokens } from '@/redux/middleware/authStorageListener';
import { hasSameTokenUser } from './tokenIdentity';
import { UserApi, LoginApiResponse, KanbanProjectNavItem } from '@/types/global';

export const login = (login: string, password: string) => async (dispatch: AppDispatch) => {
  try {
    dispatch(userFetch());

    const responseData = await apiFetch<LoginApiResponse>('/spa/api/login_check', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({
        login,
        password,
      }),
      isCustomErrorHandler: true,
    });

    dispatch(setTokens({
      accessToken: responseData.token,
      refreshToken: responseData.refresh_token,
    }));

    return {
      token: responseData.token,
      refresh_token: responseData.refresh_token,
    };
  } catch (e: unknown) {
    if (e instanceof Error) {
      dispatch(userFetchError(e.message));
    } else {
      dispatch(userFetchError('An unknown error occurred'));
    }
    throw e;
  }
};

export const fetchMe = (accessToken: string) => async (dispatch: AppDispatch, getState: () => RootState) => {
  try {
    dispatch(userFetch());

    const authHeaders = {
      Authorization: `Bearer ${accessToken}`,
    };

    const [responseData, projects] = await Promise.all([
      apiFetch<UserApi>('/spa/api/me', {
        method: 'GET',
        headers: authHeaders,
        credentials: 'include',
      }),
      apiFetch<KanbanProjectNavItem[]>('/spa/api/kanban/projects/me', {
        method: 'GET',
        headers: authHeaders,
        credentials: 'include',
        isCustomErrorHandler: true,
      }).catch((err) => {
        console.error('Failed to fetch projects from microservice:', err);
        return [] as KanbanProjectNavItem[];
      }),
    ]);

    responseData.projects = projects;

    if (getState().auth.accessToken === accessToken) {
      dispatch(userFetched(responseData));
    }
    return responseData;
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : '';
    if (getState().auth.accessToken === accessToken) {
      dispatch(userFetchError(message || 'connection_error'));
    }
  }
};

export const logout = (refreshToken: string) => async (dispatch: AppDispatch, getState: () => RootState) => {
  if (getState().auth.isRefreshTokenInFlight) {
    return;
  }

  const accessToken = getState().auth.accessToken;
  await disablePushSubscription(accessToken).catch(() => undefined);

  const persisted = readPersistedTokens();
  const currentAccessToken = getState().auth.accessToken;
  if (accessToken && currentAccessToken && hasSameTokenUser(accessToken, currentAccessToken) &&
      (!persisted || hasSameTokenUser(accessToken, persisted.accessToken))) {
    dispatch(clearUser());
  }

  try {
    await fetch('/spa/api/logout', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        refresh_token: refreshToken,
      }),
    });
  } catch {
    // remote revoke is best-effort; local session is already closed
  }
};
