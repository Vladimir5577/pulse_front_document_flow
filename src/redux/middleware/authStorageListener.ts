import { createListenerMiddleware, isAnyOf } from '@reduxjs/toolkit';
import { clearUser, setTokens } from '@/redux/auth/authSlice';

const ACCESS_TOKEN_KEY = 'accessToken';
const REFRESH_TOKEN_KEY = 'refreshToken';

function persistTokens(accessToken: string, refreshToken: string): void {
  if (typeof window === 'undefined') {
    return;
  }

  localStorage.setItem(ACCESS_TOKEN_KEY, JSON.stringify(accessToken));
  localStorage.setItem(REFRESH_TOKEN_KEY, JSON.stringify(refreshToken));
}

function clearPersistedTokens(): void {
  if (typeof window === 'undefined') {
    return;
  }

  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

export const authStorageListenerMiddleware = createListenerMiddleware();

authStorageListenerMiddleware.startListening({
  matcher: isAnyOf(setTokens, clearUser),
  effect: (action) => {
    if (setTokens.match(action)) {
      persistTokens(action.payload.accessToken, action.payload.refreshToken);
      return;
    }

    clearPersistedTokens();
  },
});
