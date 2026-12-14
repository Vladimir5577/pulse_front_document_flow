import { toast } from '@/components/Toast';
import { i18n } from '@/localization';
import { readPersistedTokens } from '@/redux/middleware/authStorageListener';
import { clearUser, setRefreshTokenInFlight, setTokens, syncTokens } from '@/redux/auth/authSlice';
import { store } from '@/redux/store';
import { LoginApiResponse } from '@/types/global';

type RefreshResult = 'ok' | 'rejected' | 'unavailable';

interface ApiFetchOptions extends RequestInit {
  isCustomErrorHandler?: boolean;
  /** По умолчанию `json`. Для скачивания файлов — `blob`. */
  responseType?: 'json' | 'blob';
}

export class ApiError extends Error {
  status: number;
  message: string;
  data?: Record<string, unknown>;

  constructor(status: number, message: string, data?: Record<string, unknown>) {
    super(`Request failed with status ${status}`);
    this.status = status;
    this.message = message;
    this.data = data;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

const API_BASE_URL = '';
const LOGIN_PATH = '/spa/api/login_check';
const TOKEN_REFRESH_PATH = '/spa/api/token/refresh';
let refreshPromise: Promise<RefreshResult> | null = null;

function buildUrl(endpoint: string): string {
  if (!API_BASE_URL) {
    return endpoint;
  }

  if (/^https?:\/\//i.test(endpoint)) {
    return endpoint;
  }

  const path = endpoint.replace(/^\/+/, '');
  return `${API_BASE_URL}/${path}`;
}

function isAuthEndpoint(endpoint: string): boolean {
  return endpoint !== LOGIN_PATH &&
    endpoint !== TOKEN_REFRESH_PATH;
}

function bearerFromHeaders(headers?: HeadersInit): string | null {
  if (!headers) {
    return null;
  }
  const value = new Headers(headers).get('Authorization');
  return value?.startsWith('Bearer ') ? value.slice(7) : null;
}

// После lock соседняя вкладка уже могла записать новую пару в LS.
// Сравниваем с access, который словил 401 — не с Redux (его успел обновить storage).
function adoptIfAccessChanged(staleAccessToken: string | null): boolean {
  const persisted = readPersistedTokens();
  if (!persisted || persisted.accessToken === staleAccessToken) {
    return false;
  }
  store.dispatch(syncTokens(persisted));
  return true;
}

async function tryRefreshToken(staleAccessToken: string | null): Promise<RefreshResult> {
  try {
    if (adoptIfAccessChanged(staleAccessToken)) {
      return 'ok';
    }

    const refreshToken = readPersistedTokens()?.refreshToken ?? store.getState().auth.refreshToken;
    if (!refreshToken) {
      return 'rejected';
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
      if (adoptIfAccessChanged(staleAccessToken)) {
        return 'ok';
      }
      return refreshResponse.status !== 401 ? 'unavailable' : 'rejected';
    }

    const refreshData = (await refreshResponse.json()) as LoginApiResponse;
    if (!refreshData.token || !refreshData.refresh_token) {
      return 'rejected';
    }

    if (!store.getState().auth.refreshToken) {
      return 'rejected';
    }

    store.dispatch(setTokens({
      accessToken: refreshData.token,
      refreshToken: refreshData.refresh_token,
    }));

    return 'ok';
  } catch {
    return 'unavailable';
  }
}

// Экспортируется для стриминга ИИ-чата: apiFetch там не подходит (он всегда
// делает response.json()), но логику обновления токена дублировать нельзя —
// иначе два разных механизма начнут гонять refresh параллельно.
export async function refreshTokenWithLock(
  failedAccessToken?: string | null,
): Promise<RefreshResult> {
  const staleAccessToken = failedAccessToken ?? store.getState().auth.accessToken;

  if (refreshPromise) {
    return refreshPromise;
  }

  // ponytail: without navigator.locks two tabs can still race; LS re-read is the fallback
  refreshPromise = (async () => {
    if (typeof navigator === 'undefined' || !navigator.locks?.request) {
      return tryRefreshToken(staleAccessToken);
    }

    try {
      let result: RefreshResult = 'rejected';
      await navigator.locks.request('auth-token-refresh', async () => {
        result = await tryRefreshToken(staleAccessToken);
      });
      return result;
    } catch {
      return tryRefreshToken(staleAccessToken);
    }
  })();
  store.dispatch(setRefreshTokenInFlight(true));

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
    store.dispatch(setRefreshTokenInFlight(false));
  }
}

export async function apiFetch<T>(endpoint: string, options?: ApiFetchOptions): Promise<T> {
  const showToast = !options?.isCustomErrorHandler;

  try {
    const init = { ...(options || {}) };
    const responseType = init.responseType ?? 'json';
    delete init.isCustomErrorHandler;
    delete init.responseType;
    const url = buildUrl(endpoint);

    let response = await fetch(url, init);
    let refreshResult: RefreshResult | null = null;

    if (response.status === 401 && isAuthEndpoint(endpoint)) {
      refreshResult = await refreshTokenWithLock(bearerFromHeaders(init.headers));
      if (refreshResult === 'ok') {
        const newInit = { ...init, headers: {
          ...init.headers, Authorization: `Bearer ${store.getState().auth.accessToken}`
        } };
        response = await fetch(url, newInit);
      }
    }

    if (!response.ok) {
      if (
        response.status === 401 &&
        endpoint !== LOGIN_PATH &&
        refreshResult === 'rejected'
      ) {
        store.dispatch(clearUser());
      }

      let message = '';
      let errorData: Record<string, unknown> | undefined;
      try {
        const parsed = (await response.json()) as unknown;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          errorData = parsed as Record<string, unknown>;
          if (typeof errorData.error === 'string') {
            message = errorData.error;
          }
        }
      } catch {
        message = '';
      }
      throw new ApiError(response.status, message, errorData);
    }

    if (response.status === 204 || response.status === 205) {
      return undefined as T;
    }

    if (responseType === 'blob') {
      return (await response.blob()) as T;
    }

    const data = (await response.json()) as T;
    return data;

  } catch (error) {
    // Прерванный запрос (AbortController) — это не ошибка: не шумим тостом, пробрасываем.
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    if (showToast) {
      if (error instanceof ApiError) {
        const description =
          error.status === 500
            ? 'Внутренняя ошибка сервера. Попробуйте повторить позже.'
            : `${i18n(error.message)} (${error.status}).`;
        if (error.status !== 401) {
          toast.error('Ошибка запроса', {
            description,
          });
        }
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
