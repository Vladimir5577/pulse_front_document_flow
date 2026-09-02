'use client';

import { ReactNode, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import Auth from '@/features/Auth';
import ConnectionError from '@/features/Auth/ConnectionError';
import { Spinner } from '@heroui/react';
import { usePathname, useRouter } from 'next/navigation';
import { useLocalStorage } from '@/hooks/useLocalStorage';

import { applyMustChangePasswordForUser, PASSWORD_CHANGE_PATH } from '@/lib/mustChangePassword';
import { selectMustChangePassword, selectUserSlice } from '@/redux/auth/authSelector';
import { fetchMe } from '@/redux/auth/authThunk';
import { useAppDispatch } from '@/redux/hooks';
import { setMustChangePassword, setTokens } from '@/redux/auth/authSlice';
import type { RootState } from '@/redux/store';

interface Props {
  children: ReactNode;
}

export const AuthProvider = ({ children }: Props) => {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const router = useRouter();
  const meUser = useSelector(selectUserSlice);
  const mustChangePassword = useSelector(selectMustChangePassword);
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
  const needsPasswordRedirect = Boolean(
    meUser && mustChangePassword && pathname !== PASSWORD_CHANGE_PATH,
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
        dispatch(setMustChangePassword(applyMustChangePasswordForUser(meUser.id)));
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

  useEffect(() => {
    if (!needsPasswordRedirect) {
      return;
    }

    router.replace(PASSWORD_CHANGE_PATH);
  }, [needsPasswordRedirect, router]);

  return (
    <>
      {ready ? (
        sessionLoadFailed ? (
          <ConnectionError />
        ) : isAuthRequired() ? (
          <Auth />
        ) : needsPasswordRedirect ? (
          <div className="flex min-h-screen flex-col items-center justify-center p-4">
            <Spinner size="lg" color="accent" />
          </div>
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
