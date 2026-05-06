'use client';

import { Button } from '@/ui-kit/button';
import { Card, CardContent, CardHeader } from '@/ui-kit/card';
import { logout as logoutThunk } from '@/redux/auth/authThunk';
import { useAppDispatch } from '@/redux/hooks';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import HeaderDashboard from '@/components/HeaderDashboard';
import React from 'react';
import { useTheme } from 'next-themes';
import { Switch } from '@/ui-kit/switch';
import { SunIcon, GlassesIcon } from '@hugeicons/core-free-icons'; // Добавляем иконку очков
import { HugeiconsIcon } from '@hugeicons/react';
import { useAccessibility } from '@/providers/AccessibilityProvider';

export default function Account() {
  const dispatch = useAppDispatch();
  const [,,removeToken] = useLocalStorage<string>('token');
  const logout = () => {
    removeToken();
    dispatch(logoutThunk());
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

              <Button onClick={logout} type="submit" className="w-[150px] mt-3 font-bold">
                Выйти
              </Button>
            </div>
            <div className="w-4"></div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
