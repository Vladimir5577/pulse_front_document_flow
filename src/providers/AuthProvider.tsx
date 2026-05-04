'use client';

import { ReactNode, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import Auth from '@/components/Auth';
import { Spinner } from '@/ui-kit/spinner';
import { usePathname } from 'next/navigation';
import { useLocalStorage } from '@/hooks/useLocalStorage';

import { selectUserSlice } from '@/redux/auth/authSelector';
import { fetchMe } from '@/redux/auth/authThunk';
import { useAppDispatch } from '@/redux/hooks';

interface Props {
    children: ReactNode;
}

export const AuthProvider = ({ children }: Props) => {

  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const meUser = useSelector(selectUserSlice);
  const isSharedPath = () => {
    return pathname === '/about' || pathname === '/forgot-password';
  };
  const [getToken] = useLocalStorage<string>('token');
  const token = getToken();
  const [ready, setReady] = useState(isSharedPath());

  const isAuthRequired = () => {
    return !meUser && !isSharedPath();
  };

  useEffect(() => {
    if (token) {
      (async () => {
        await dispatch(fetchMe(token));
        setReady(true);
      })();
    } else {
      setReady(true);
    }
  }, [dispatch, token]);

  return <>
    {
      ready ?
        (isAuthRequired() ? <Auth /> : children) :
        <div className="flex flex-col items-center justify-center min-h-screen  p-4">
          <Spinner className="size-9" />
        </div>
    }
  </>;
};
