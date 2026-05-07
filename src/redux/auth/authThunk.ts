import type { AppDispatch } from '../store';
import { userFetch, userFetched, userFetchError, clearUserFetch, clearUser } from './authSlice';
import { apiFetch } from '@/lib/api';
import { User } from '@/types/global';

interface LoginResponse {
  token: string;
}

export const login = (username: string, password: string) => async (dispatch: AppDispatch) => {
  try {
    dispatch(userFetch());

    const responseData = await apiFetch<LoginResponse>('/spa/api/login_check', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({
        username,
        password,
      }),
      isCustomErrorHandler: true
    });

    return responseData;
  } catch (e: unknown) {
    if (e instanceof Error) {
      dispatch(userFetchError(e.message));
    } else {
      dispatch(userFetchError('An unknown error occurred'));
    }
    throw e;
  }
};

export const fetchMe = (accessToken:string) => async (dispatch: AppDispatch) => {
  try {
    dispatch(userFetch());

    const responseData = await apiFetch<User>('/spa/api/me', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      credentials: 'include',
    });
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

export const logout = () => async (dispatch: AppDispatch) => {
  try {
    dispatch(clearUserFetch());
    const data = await apiFetch<unknown>('/auth/logout', {
      method: 'POST',
      credentials: 'include',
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
