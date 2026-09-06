import type { AppDispatch, RootState } from '../store';
import { userFetch, userFetched, setTokens, userFetchError, clearUser } from './authSlice';
import { apiFetch } from '@/lib/api';
import { UserApi, LoginApiResponse, KanbanProjectNavItem } from '@/types/global';

export const login = (login: string, password: string) => async (dispatch: AppDispatch) => {
  try {
    dispatch(userFetch());

    // TODO: login_check returns `{ message }`, apiFetch only reads `error`. Switch back when the API matches the rest.
    const response = await fetch('/spa/api/login_check', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({
        login,
        password,
      }),
    });

    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as { message?: string } | null;
      throw new Error(data?.message ?? '');
    }

    const responseData = (await response.json()) as LoginApiResponse;

    // Каст типа ничего не проверяет: при 200 с изменившейся схемой в Redux и
    // localStorage уезжал undefined, а ошибка всплывала много позже — уже в
    // AuthProvider или на первом запросе с Bearer undefined.
    if (typeof responseData.token !== 'string' || typeof responseData.refresh_token !== 'string') {
      throw new Error('invalid_login_response');
    }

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

    // Пока летел /me, пользователь мог выйти или войти заново: поздний ответ
    // прошлой сессии не должен воскрешать её профиль (FE-24).
    if (getState().auth.accessToken !== accessToken) {
      return undefined;
    }

    dispatch(userFetched(responseData));
    return responseData;
  } catch (e: unknown) {
    if (getState().auth.accessToken !== accessToken) {
      return undefined;
    }
    const message = e instanceof Error ? e.message : '';
    dispatch(userFetchError(message || 'connection_error'));
  }
};

export const logout = (refreshToken: string) => async (dispatch: AppDispatch) => {
  // Локальную сессию гасим всегда и первым делом, даже если прямо сейчас идёт
  // refresh: раньше выход при refresh-in-flight выходил из функции до clearUser,
  // и успевший ответить refresh возвращал токены обратно в localStorage.
  // После clearUser refreshToken в Redux пуст — tryRefreshToken это проверяет
  // и уже не запишет новую пару.
  dispatch(clearUser());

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
