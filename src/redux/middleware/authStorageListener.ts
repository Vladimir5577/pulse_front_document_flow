import { type Middleware } from '@reduxjs/toolkit';
import { clearUser, setTokens } from '@/redux/auth/authSlice';

export const ACCESS_TOKEN_KEY = 'accessToken';
export const REFRESH_TOKEN_KEY = 'refreshToken';

function persistTokens(accessToken: string, refreshToken: string): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    localStorage.setItem(ACCESS_TOKEN_KEY, JSON.stringify(accessToken));
    localStorage.setItem(REFRESH_TOKEN_KEY, JSON.stringify(refreshToken));
  } catch {
    // quota / private mode — tokens stay in Redux.
    // Если упала вторая запись, в хранилище остался бы новый access и refresh от
    // прошлой сессии: readPersistedTokens проверяет только типы и такую пару
    // принял бы за рабочую. Половину пары не оставляем.
    try {
      localStorage.removeItem(ACCESS_TOKEN_KEY);
      localStorage.removeItem(REFRESH_TOKEN_KEY);
    } catch {
      // ignore
    }
  }
}

export function readPersistedTokens(): { accessToken: string; refreshToken: string } | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const accessRaw = localStorage.getItem(ACCESS_TOKEN_KEY);
    const refreshRaw = localStorage.getItem(REFRESH_TOKEN_KEY);
    if (!accessRaw || !refreshRaw) {
      return null;
    }

    const accessToken = JSON.parse(accessRaw);
    const refreshToken = JSON.parse(refreshRaw);
    if (typeof accessToken !== 'string' || typeof refreshToken !== 'string') {
      return null;
    }

    return { accessToken, refreshToken };
  } catch {
    return null;
  }
}

function clearPersistedTokens(): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
  } catch {
    // ignore
  }
}

// Sync: listener middleware is async and would release navigator.locks before LS write.
export const authStorageMiddleware: Middleware = () => (next) => (action) => {
  const result = next(action);
  if (setTokens.match(action)) {
    persistTokens(action.payload.accessToken, action.payload.refreshToken);
  } else if (clearUser.match(action)) {
    clearPersistedTokens();
  }
  return result;
};
