'use client';

import { ReactNode, useEffect, useState } from 'react';
import Auth from '@/features/Auth';
import ConnectionError from '@/features/Auth/ConnectionError';
import { Spinner } from '@heroui/react';
import { usePathname } from 'next/navigation';
import { fetchMe } from '@/redux/auth/authThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { clearUser, syncTokens } from '@/redux/auth/authSlice';
import {
  ACCESS_TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  readPersistedTokens,
  sameTokenUser,
} from '@/redux/middleware/authStorageListener';

interface Props {
  children: ReactNode;
}

export const AuthProvider = ({ children }: Props) => {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const { user, accessToken, refreshToken, error, loading, sessionId } = useAppSelector(state => state.auth);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const persisted = readPersistedTokens();
    if (persisted) dispatch(syncTokens(persisted));
    setHydrated(true);
  }, [dispatch]);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== ACCESS_TOKEN_KEY && event.key !== REFRESH_TOKEN_KEY) {
        return;
      }

      const persisted = readPersistedTokens();
      if (!persisted) {
        dispatch(clearUser('storage'));
        return;
      }

      const changed = persisted.accessToken !== accessToken || persisted.refreshToken !== refreshToken;
      const signedOut = event.newValue === null && (changed || event.key !== REFRESH_TOKEN_KEY);
      if (signedOut || !accessToken || !sameTokenUser(accessToken, persisted.accessToken)) {
        dispatch(clearUser('storage'));
      } else if (!changed) {
        return;
      }
      dispatch(syncTokens(persisted));
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [accessToken, dispatch, refreshToken]);

  useEffect(() => {
    if (hydrated && accessToken && refreshToken && !sessionId && !user) {
      void dispatch(fetchMe(accessToken));
    }
  }, [accessToken, dispatch, hydrated, refreshToken, sessionId, user]);

  if (pathname === '/about' || pathname === '/forgot-password' || pathname === '/version') return children;
  if (hydrated && (!accessToken || !refreshToken)) return <Auth />;
  if (!user && error) return <ConnectionError />;

  const needsProjects = /^\/(projects|projects-list|tasks)(\/|$)/.test(pathname);
  if (hydrated && user && (!needsProjects || !loading)) return children;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4">
      <Spinner size="lg" color="accent" />
    </div>
  );
};
