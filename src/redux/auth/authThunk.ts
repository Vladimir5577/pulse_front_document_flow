import type { AppDispatch, RootState } from '../store';
import { userFetch, userFetched, userProjectsReplaced, setTokens, userFetchError, clearUser } from './authSlice';
import { disablePushSubscription } from '@/features/Notifications/utils/pushUtils';
import { apiFetch } from '@/lib/api';
import { readPersistedTokens } from '@/redux/middleware/authStorageListener';
import { UserApi, LoginApiResponse, KanbanProjectNavItem } from '@/types/global';

export const login = (login: string, password: string) => async (dispatch: AppDispatch, getState: () => RootState) => {
  const sessionId = dispatch(userFetch()).payload;
  try {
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

    if (getState().auth.sessionId !== sessionId) return;
    dispatch(setTokens({
      accessToken: responseData.token,
      refreshToken: responseData.refresh_token,
    }));

    void dispatch(fetchMe(responseData.token));
    return {
      token: responseData.token,
      refresh_token: responseData.refresh_token,
    };
  } catch (e: unknown) {
    if (getState().auth.sessionId !== sessionId) return;
    if (e instanceof Error) {
      dispatch(userFetchError(e.message));
    } else {
      dispatch(userFetchError('An unknown error occurred'));
    }
    throw e;
  }
};

export const fetchMe = (accessToken: string) => async (dispatch: AppDispatch, getState: () => RootState) => {
  const sessionId = dispatch(userFetch()).payload;
  try {
    const authHeaders = {
      Authorization: `Bearer ${accessToken}`,
    };

    const profile = apiFetch<UserApi>('/spa/api/me', {
      method: 'GET',
      headers: authHeaders,
      credentials: 'include',
    });
    const navigation = apiFetch<KanbanProjectNavItem[]>('/spa/api/kanban/projects/me', {
      method: 'GET',
      headers: authHeaders,
      credentials: 'include',
      isCustomErrorHandler: true,
    }).catch((error) => {
      console.error('Failed to fetch projects from microservice:', error);
      return [];
    });
    const user = await profile;
    if (getState().auth.sessionId !== sessionId) return;
    dispatch(userFetched({ ...user, projects: undefined }));
    const initial = getState().auth.user?.projects;
    const projects = await navigation;
    if (getState().auth.sessionId !== sessionId || getState().auth.user?.projects !== initial) return;
    dispatch(userProjectsReplaced(projects));
    return { ...user, projects };
  } catch (e: unknown) {
    if (getState().auth.sessionId !== sessionId) return;
    const message = e instanceof Error ? e.message : '';
    dispatch(userFetchError(message || 'connection_error'));
  }
};

export const logout = (refreshToken: string | null) => async (dispatch: AppDispatch, getState: () => RootState) => {
  const { sessionId, accessToken, isRefreshTokenInFlight } = getState().auth;
  if (isRefreshTokenInFlight) {
    return;
  }

  await disablePushSubscription(accessToken).catch(() => undefined);

  if (getState().auth.sessionId !== sessionId) return;
  const persisted = readPersistedTokens();
  dispatch(clearUser(persisted && persisted.accessToken !== getState().auth.accessToken ? 'storage' : undefined));
  if (!refreshToken) return;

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
