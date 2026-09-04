'use client';

import { ReactNode, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import Auth from '@/features/Auth';
import ConnectionError from '@/features/Auth/ConnectionError';
import { Spinner } from '@heroui/react';
import { usePathname } from 'next/navigation';
import { useLocalStorage } from '@/hooks/useLocalStorage';

import { selectUserSlice } from '@/redux/auth/authSelector';
import { fetchMe } from '@/redux/auth/authThunk';
import { useAppDispatch } from '@/redux/hooks';
import { clearUser, setTokens } from '@/redux/auth/authSlice';
import {
  ACCESS_TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  readPersistedTokens,
} from '@/redux/middleware/authStorageListener';
import type { RootState } from '@/redux/store';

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
  const lastFetchedTokenRef = useRef<string | null>(null);
  const isFetchingMeRef = useRef(false);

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

  // Вход и выход в соседней вкладке. Без подписки на storage текущая вкладка
  // после чужого logout продолжала ходить с живым access-токеном до 401, а
  // после чужого login не подхватывала сессию вовсе.
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      // key === null — это localStorage.clear(), его тоже учитываем.
      if (
        event.key !== null &&
        event.key !== ACCESS_TOKEN_KEY &&
        event.key !== REFRESH_TOKEN_KEY
      ) {
        return;
      }

      const persisted = readPersistedTokens();

      if (!persisted) {
        if (accessToken || refreshToken) {
          dispatch(clearUser());
        }
        return;
      }

      // Сверка с текущими значениями обязательна: наш же dispatch снова пишет
      // в localStorage, и без неё вкладки перекидывались бы событиями по кругу.
      if (persisted.accessToken !== accessToken || persisted.refreshToken !== refreshToken) {
        dispatch(setTokens(persisted));
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [accessToken, dispatch, refreshToken]);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    if (accessToken && refreshToken) {
      if (isFetchingMeRef.current) {
        return;
      }
      if (lastFetchedTokenRef.current === accessToken) {
        setReady(true);
        return;
      }

      // Тихий refresh: пользователь уже в сторе, повторный fetchMe не нужен.
      if (meUser) {
        lastFetchedTokenRef.current = accessToken;
        setReady(true);
        return;
      }

      isFetchingMeRef.current = true;
      lastFetchedTokenRef.current = accessToken;
      setReady(false);

      (async () => {
        try {
          await dispatch(fetchMe(accessToken));
        } finally {
          isFetchingMeRef.current = false;
          setReady(true);
        }
      })();
      return;
    }

    lastFetchedTokenRef.current = null;
    isFetchingMeRef.current = false;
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
        <div className="flex min-h-screen flex-col items-center justify-center p-4">
          <Spinner size="lg" color="accent" />
        </div>
      )}
    </>
  );
};
