import type { AppDispatch } from '../store';
import { userFetch, userFetched, setTokens, userFetchError, clearUserFetch, clearUser } from './authSlice';
import { apiFetch } from '@/lib/api';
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
      isCustomErrorHandler: true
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

export const fetchMe = (accessToken: string) => async (dispatch: AppDispatch) => {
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

    dispatch(userFetched(responseData));
    return responseData;
  } catch (e: unknown) {
    if (e instanceof Error) {
      dispatch(userFetchError(e.message));
    } else {
      dispatch(userFetchError('An unknown error occurred'));
    }
  }
};

export const logout = (refreshToken: string) => async (dispatch: AppDispatch) => {
  try {
    dispatch(clearUserFetch());
    const data = await apiFetch<unknown>('/spa/api/logout', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        refresh_token: refreshToken,
      }),
    });
    dispatch(clearUser());
    return data;
  } catch (e: unknown) {
    if (e instanceof Error) {
      dispatch(userFetchError(e.message));
    } else {
      dispatch(userFetchError('An unknown error occurred'));
    }
    dispatch(clearUser());
  }
};
