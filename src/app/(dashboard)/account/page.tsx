'use client';

import { Button } from '@/ui-kit/button';
import { Card, CardContent, CardHeader } from '@/ui-kit/card';
import { logout as logoutThunk } from '@/redux/auth/authThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import HeaderDashboard from '@/components/HeaderDashboard';
import React from 'react';
import { useTheme } from 'next-themes';
import { Switch } from '@/ui-kit/switch';
import { Spinner } from '@/ui-kit/spinner';
import { SunIcon, GlassesIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useAccessibility } from '@/providers/AccessibilityProvider';
import { clearUser } from '@/redux/auth/authSlice';

export default function Account() {
  const dispatch = useAppDispatch();
  const refreshToken = useAppSelector((state) => state.auth.refreshToken);
  const [,,removeToken] = useLocalStorage<string>('accessToken');
  const [,,removeRefreshToken] = useLocalStorage<string>('refreshToken');
  const [isLogoutLoading, setIsLogoutLoading] = React.useState(false);

  const logout = async () => {
    setIsLogoutLoading(true);
    removeToken();
    removeRefreshToken();
    try {
      if (refreshToken) {
        await dispatch(logoutThunk(refreshToken));
      } else {
        await dispatch(clearUser());
      }
    } finally {
      setIsLogoutLoading(false);
    }
  };

  const { setTheme } = useTheme();

  const { isLargeText, toggleLargeText } = useAccessibility();

  return (
    <>
      <HeaderDashboard title="Настройки" />
      <div className="p-2 md:p-7">
        <Card className="w-full md:w-xl rounded-xl">
          <CardHeader className="text-xl">
            Профиль
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-2">
                <HugeiconsIcon icon={SunIcon} />
                <Button onClick={() => setTheme('dark')} >Темная тема</Button>
                <Button onClick={() => setTheme('light')} >Светлая тема</Button>
                <Button onClick={() => setTheme('extra-light')} >Супер светлая тема</Button>
              </div>

              <div className="flex items-center gap-2">
                <HugeiconsIcon icon={GlassesIcon} />
                <Switch
                  checked={isLargeText}
                  onCheckedChange={toggleLargeText}
                />
                <span className="ml-2">Режим для слабовидящих</span>
              </div>

              <Button onClick={logout} type="submit" className="w-[150px] mt-3 font-bold" disabled={isLogoutLoading}>
                {isLogoutLoading ? <Spinner className="size-5" /> : 'Выйти'}
              </Button>
            </div>
            <div className="w-4"></div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
