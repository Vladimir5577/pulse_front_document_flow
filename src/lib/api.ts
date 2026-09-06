import { toast } from '@/components/Toast';
import { i18n } from '@/localization';
import { readPersistedTokens } from '@/redux/middleware/authStorageListener';
import { clearUser, setRefreshTokenInFlight, setTokens } from '@/redux/auth/authSlice';
import { store } from '@/redux/store';
import { LoginApiResponse } from '@/types/global';

/** stale — пока летел refresh, сессию сменили: ответ отброшен, новую сессию не трогаем. */
type RefreshResult = 'ok' | 'rejected' | 'unavailable' | 'stale';

interface ApiFetchOptions extends RequestInit {
  isCustomErrorHandler?: boolean;
  /** По умолчанию `json`. Для скачивания файлов — `blob`. */
  responseType?: 'json' | 'blob';
}

class ApiError extends Error {
  status: number;
  message: string;

  constructor(status: number, message: string) {
    super(`Request failed with status ${status}`);
    this.status = status;
    this.message = message;
  }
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

/**
 * Эндпоинт, чей 401 означает конец сессии портала (FE-24).
 *
 * Сессией владеет Symfony (/spa/api/*). Go-микросервисы (канбан, уведомления)
 * проверяют тот же JWT по публичному ключу и отвечают 401 по своим причинам —
 * дрейф ключа, отсутствие числового claim id. Раньше любой их 401 делал
 * clearUser, и одна неверная настройка микросервиса выкидывала всех
 * пользователей из портала циклом «вошёл — выкинуло», хотя /spa/api/me
 * отвечал 200. Список по маршруту, а не флагом на каждом вызове: канбан-санков
 * десятки, флаг в новых забудут.
 */
function isSessionOwningEndpoint(endpoint: string): boolean {
  const path = endpoint.replace(/^https?:\/\/[^/]+/i, '').split('?')[0];
  if (!path.startsWith('/spa/api/')) {
    return false;
  }
  return !path.startsWith('/spa/api/kanban') && !path.startsWith('/spa/api/notifications');
}

function adoptPersistedTokensIfNewer(): boolean {
  const persisted = readPersistedTokens();
  if (!persisted || persisted.accessToken === store.getState().auth.accessToken) {
    return false;
  }

  store.dispatch(setTokens(persisted));
  return true;
}

async function tryRefreshToken(): Promise<RefreshResult> {
  try {
    if (adoptPersistedTokensIfNewer()) {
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
      if (adoptPersistedTokensIfNewer()) {
        return 'ok';
      }
      return refreshResponse.status >= 500 ? 'unavailable' : 'rejected';
    }

    const refreshData = (await refreshResponse.json()) as LoginApiResponse;
    if (!refreshData.token) {
      return 'rejected';
    }

    // Тождество, а не непустота (FE-53): пока летел refresh с R1, пользователь
    // мог выйти и войти заново — в сторе уже R2, и поздний ответ старого
    // refresh перезаписал бы новую пару токенами прошлой сессии.
    if (store.getState().auth.refreshToken !== refreshToken) {
      return 'stale';
    }

    store.dispatch(setTokens({
      accessToken: refreshData.token,
      refreshToken: refreshData.refresh_token ?? refreshToken,
    }));

    return 'ok';
  } catch {
    return 'unavailable';
  }
}

// Экспортируется для стриминга ИИ-чата: apiFetch там не подходит (он всегда
// делает response.json()), но логику обновления токена дублировать нельзя —
// иначе два разных механизма начнут гонять refresh параллельно.
export async function refreshTokenWithLock(): Promise<RefreshResult> {
  if (refreshPromise) {
    return refreshPromise;
  }

  // ponytail: without navigator.locks two tabs can still race; LS re-read is the fallback
  refreshPromise = (async () => {
    if (typeof navigator === 'undefined' || !navigator.locks?.request) {
      return tryRefreshToken();
    }

    try {
      let result: RefreshResult = 'rejected';
      await navigator.locks.request('auth-token-refresh', async () => {
        result = await tryRefreshToken();
      });
      return result;
    } catch {
      return tryRefreshToken();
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
      refreshResult = await refreshTokenWithLock();
      if (refreshResult === 'ok') {
        // Через spread переживал только plain object: Headers и массив кортежей
        // (тоже валидный HeadersInit) давали пустой объект, и на повторе
        // пропадали Content-Type и прочие заголовки вызывающего.
        const headers = new Headers(init.headers);
        headers.set('Authorization', `Bearer ${store.getState().auth.accessToken}`);
        response = await fetch(url, { ...init, headers });
      }
    }

    if (!response.ok) {
      // 'stale' — 401 относится к прошлой сессии: гасить текущую (уже новую)
      // нельзя, иначе устаревший запрос выкидывал бы только что вошедшего (FE-53).
      if (
        response.status === 401 &&
        endpoint !== LOGIN_PATH &&
        isSessionOwningEndpoint(endpoint) &&
        refreshResult !== 'unavailable' &&
        refreshResult !== 'stale'
      ) {
        store.dispatch(clearUser());
      }

      let message = '';
      try {
        const errorData = (await response.json()) as { error?: string; message?: string };
        // Часть эндпоинтов (login и не только) отвечает { message }: раньше от
        // них приходила пустая, ни о чём не говорящая ошибка.
        message = errorData?.error || errorData?.message || '';
      } catch (bodyError) {
        // Отмена во время чтения тела — это отмена, а не ошибка API (FE-31).
        if (bodyError instanceof DOMException && bodyError.name === 'AbortError') {
          throw bodyError;
        }
        message = '';
      }
      throw new ApiError(response.status, message);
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
      } else if (error instanceof TypeError) {
        // Сверка с 'Failed to fetch' ловила только Chrome: у Firefox, Safari и
        // локализованных сборок текст другой, и они получали «Неверные
        // параметры запроса». Из fetch() TypeError и означает сетевой сбой.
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
