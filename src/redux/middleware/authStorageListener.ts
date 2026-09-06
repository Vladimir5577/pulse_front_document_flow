import { type Middleware } from '@reduxjs/toolkit';
import { AI_CHAT_STORAGE_KEY_PREFIX } from '@/features/AiChat/constants';
import { clearMercureTokenCache } from '@/lib/mercureTokenCache';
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

/**
 * Данные сессии вне стора, которые не должны пережить выход (FE-10): история
 * ИИ-чата (переписка на диске бессрочно) и кэш подписного токена Mercure.
 * Черновики документов не трогаем — они скоупятся по userId и намеренно
 * переживают перелогин.
 */
function clearSessionScopedStorage(): void {
  clearMercureTokenCache();
  if (typeof window === 'undefined') {
    return;
  }

  try {
    const doomed: string[] = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key && key.startsWith(AI_CHAT_STORAGE_KEY_PREFIX)) {
        doomed.push(key);
      }
    }
    doomed.forEach((key) => localStorage.removeItem(key));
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
    clearSessionScopedStorage();
  }
  return result;
};
