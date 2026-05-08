import { toast } from 'sonner';
import { setTokens } from '@/redux/auth/authSlice';
import { store } from '@/redux/store';
import { LoginApiResponse } from '@/types/global';

interface ApiFetchOptions extends RequestInit {
  isCustomErrorHandler?: boolean;
}

class ApiError extends Error {
  status: number;

  constructor(status: number) {
    super(`Request failed with status ${status}`);
    this.status = status;
  }
}

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || '';
const LOGIN_CHECK_PATH = '/spa/api/login_check';
const TOKEN_REFRESH_PATH = '/spa/api/token/refresh';

function buildUrl(endpoint: string): string {
  if (!API_BASE_URL) {
    return endpoint;
  }

  if (/^https?:\/\//i.test(endpoint)) {
    return endpoint;
  }

  const base = API_BASE_URL.replace(/\/+$/, '');
  const path = endpoint.replace(/^\/+/, '');
  return `${base}/${path}`;
}

function isAuthEndpoint(endpoint: string): boolean {
  return endpoint !== LOGIN_CHECK_PATH &&
    endpoint !== TOKEN_REFRESH_PATH;
}

async function tryRefreshToken(): Promise<boolean> {
  try {
    const refreshToken = store.getState().auth.refreshToken;
    if (!refreshToken) {
      return false;
    }

    const refreshResponse = await fetch(buildUrl(TOKEN_REFRESH_PATH), {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        refresh_token: refreshToken,
      }),
    });
    if (!refreshResponse.ok) {
      return false;
    }

    const refreshData = (await refreshResponse.json()) as LoginApiResponse;
    if (!refreshData.token) {
      return false;
    }

    store.dispatch(setTokens({
      accessToken: refreshData.token,
      refreshToken: refreshData.refresh_token ?? refreshToken,
    }));

    if (typeof window !== 'undefined') {
      localStorage.setItem('accessToken', JSON.stringify(refreshData.token));
      localStorage.setItem('refreshToken', JSON.stringify(refreshData.refresh_token));
    }

    return true;
  } catch {
    return false;
  }
}

export async function apiFetch<T>(endpoint: string, options?: ApiFetchOptions): Promise<T> {
  const showToast = !options?.isCustomErrorHandler;

  try {
    const init = { ...(options || {}) };
    delete init.isCustomErrorHandler;
    const url = buildUrl(endpoint);

    let response = await fetch(url, init);

    if (response.status === 401 && isAuthEndpoint(endpoint)) {
      const refreshSucceeded = await tryRefreshToken();
      if (refreshSucceeded) {
        const newInit = { ...init, headers: {
          ...init.headers, Authorization: `Bearer ${store.getState().auth.accessToken}`
        } };
        response = await fetch(url, newInit);
      }
    }

    if (!response.ok) {
      throw new ApiError(response.status);
    }

    const data = (await response.json()) as T;
    return data;

  } catch (error) {
    if (showToast) {
      if (error instanceof ApiError) {
        const description =
          error.status === 500
            ? 'Внутренняя ошибка сервера. Попробуйте повторить позже.'
            : `Сервер вернул ошибку (${error.status}).`;
        toast.error('Ошибка запроса', {
          description,
        });
      } else if (error instanceof TypeError && error.message === 'Failed to fetch') {
        toast.error('Сетевая ошибка', {
          description: 'Не удалось подключиться к серверу. Проверьте ваше интернет-соединение.',
        });
      } else {
        toast.error('Ошибка запроса', {
          description: 'Неверные параметры запроса',
        });
      }
    }
    throw error;
  }
}
