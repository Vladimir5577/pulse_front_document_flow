import { type Middleware } from '@reduxjs/toolkit';
import { clearUser, setTokens, syncTokens } from '@/redux/auth/authSlice';
import type { AuthState } from '@/types/global';

export const ACCESS_TOKEN_KEY = 'accessToken';
export const REFRESH_TOKEN_KEY = 'refreshToken';
let memoryOnly = false;

function tokenUserId(token: string): number | null {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { id } = JSON.parse(atob(payload));
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

export function sameTokenUser(previous: string, next: string): boolean {
  if (previous === next) return true;
  const id = tokenUserId(previous);
  return id !== null && id === tokenUserId(next);
}

function persistTokens(accessToken: string, refreshToken: string): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  try {
    localStorage.setItem(ACCESS_TOKEN_KEY, JSON.stringify(accessToken));
    localStorage.setItem(REFRESH_TOKEN_KEY, JSON.stringify(refreshToken));
    return true;
  } catch {
    return false;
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

export function readRefreshTokens({ accessToken, refreshToken }: AuthState) {
  if (!accessToken || !refreshToken) return null;
  return readPersistedTokens() ?? (memoryOnly ? { accessToken, refreshToken } : null);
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
    memoryOnly = !persistTokens(action.payload.accessToken, action.payload.refreshToken);
  } else if (syncTokens.match(action) || clearUser.match(action)) {
    memoryOnly = false;
    if (clearUser.match(action) && action.payload !== 'storage') clearPersistedTokens();
  }
  return result;
};
