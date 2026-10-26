'use client';

import { ReactNode, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import Auth from '@/features/Auth';
import ConnectionError from '@/features/Auth/ConnectionError';
import { usePathname } from 'next/navigation';
import { AppShellSkeleton } from '@/components/AppShellSkeleton';
import { useLocalStorage } from '@/hooks/useLocalStorage';

import { selectUserSlice } from '@/redux/auth/authSelector';
import { fetchMe } from '@/redux/auth/authThunk';
import { useAppDispatch } from '@/redux/hooks';
import { replaceSession, setTokens } from '@/redux/auth/authSlice';
import { hasSameTokenUser } from '@/redux/auth/tokenIdentity';
import {
  ACCESS_TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  readPersistedTokens,
} from '@/redux/middleware/authStorageListener';
import { store, type RootState } from '@/redux/store';

interface Props {
  children: ReactNode;
}

export const AuthProvider = ({ children }: Props) => {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const meUser = useSelector(selectUserSlice);
  const accessToken = useSelector((state: RootState) => state.auth.accessToken);
  const refreshToken = useSelector((state: RootState) => state.auth.refreshToken);
  const authError = useSelector((state: RootState) => state.auth.error);
  const isSharedPath = () => {
    return pathname === '/about' || pathname === '/forgot-password' || pathname === '/version';
  };
  const [getAccessToken] = useLocalStorage<string>('accessToken');
  const [getRefreshToken] = useLocalStorage<string>('refreshToken');
  const [hydrated, setHydrated] = useState(false);
  const [ready, setReady] = useState(isSharedPath());

  const isAuthRequired = () => {
    return !meUser && !isSharedPath();
  };
  const sessionLoadFailed = Boolean(
    accessToken && refreshToken && !meUser && authError && !isSharedPath(),
  );

  useEffect(() => {
    if (hydrated) {
      return;
    }

    const storedAccessToken = getAccessToken();
    const storedRefreshToken = getRefreshToken();

    if (storedAccessToken && storedRefreshToken) {
      dispatch(
        setTokens({
          accessToken: storedAccessToken,
          refreshToken: storedRefreshToken,
        })
      );
    }

    setHydrated(true);
  }, [dispatch, getAccessToken, getRefreshToken, hydrated]);

  // Выход/вход в соседней вкладке. Без storage текущая ходила с живым токеном до 401.
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.storageArea !== localStorage) return;
      if (
        event.key !== null &&
        event.key !== ACCESS_TOKEN_KEY &&
        event.key !== REFRESH_TOKEN_KEY
      ) {
        return;
      }

      const persisted = readPersistedTokens();
      const current = store.getState().auth;

      if (!persisted) {
        if (current.accessToken || current.refreshToken) {
          dispatch(replaceSession(null));
        }
        return;
      }

      // Отложенное удаление A может прийти, когда в хранилище уже лежит B.
      // Сбрасываем только эту вкладку, не удаляя общие токены новой сессии.
      if (event.newValue === null || !current.accessToken ||
          !hasSameTokenUser(current.accessToken, persisted.accessToken)) {
        setReady(false);
        dispatch(replaceSession(persisted));
      } else if (persisted.accessToken !== current.accessToken || persisted.refreshToken !== current.refreshToken) {
        dispatch(setTokens(persisted));
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [dispatch]);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    if (accessToken && refreshToken) {
      // Тихий refresh: пользователь уже в сторе, повторный fetchMe не нужен.
      if (meUser) {
        setReady(true);
        return;
      }

      let cancelled = false;
      setReady(false);

      (async () => {
        try {
          await dispatch(fetchMe(accessToken));
        } finally {
          if (!cancelled) setReady(true);
        }
      })();
      return () => { cancelled = true; };
    }

    setReady(true);
  }, [accessToken, dispatch, hydrated, meUser, refreshToken, pathname]);

  return (
    <>
      {ready ? (
        sessionLoadFailed ? (
          <ConnectionError />
        ) : isAuthRequired() ? (
          <Auth />
        ) : (
          children
        )
      ) : (
        // Сервер и первый кадр не знают о токене: почти все заходят уже залогиненными,
        // поэтому показываем форму оболочки, а не спиннер на весь экран.
        <AppShellSkeleton />
      )}
    </>
  );
};
