'use client';

import { Button, Card, Spinner } from '@heroui/react';
import { logout as logoutThunk } from '@/redux/auth/authThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { ThemeToggle } from '@/features/Settings/ThemeToggle';
import { cn } from '@/lib/utils';
import { useTheme } from 'next-themes';
import React from 'react';
import { clearUser } from '@/redux/auth/authSlice';
import { ChartLinesToggle } from '@/features/Settings/ChartLinesToggle';

export default function Account() {
  const dispatch = useAppDispatch();
  const { setTheme } = useTheme();
  const refreshToken = useAppSelector((state) => state.auth.refreshToken);
  const [, , removeToken] = useLocalStorage<string>('accessToken');
  const [, , removeRefreshToken] = useLocalStorage<string>('refreshToken');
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

  return (
    <>
      <div className="p-2 md:p-7">
        <Card className="w-full rounded-xl md:w-xl">
          <Card.Header>
            <Card.Title className="text-xl">Настройки</Card.Title>
          </Card.Header>
          <Card.Content>
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className={cn('text-sm font-medium')}>Тема</span>
                <ThemeToggle />
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-muted h-7 px-2 text-xs"
                  onPress={() => setTheme('balanced')}
                >
                  Сбалансированная (экспериментальная)
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span className={cn('text-sm font-medium')}>Линии графиков</span>
                <ChartLinesToggle />
              </div>

              <Button
                type="button"
                className="mt-3 w-[150px] font-bold"
                variant="primary"
                isDisabled={isLogoutLoading}
                onPress={() => void logout()}
              >
                {isLogoutLoading ? <Spinner size="sm" color="current" /> : 'Выйти'}
              </Button>
            </div>
            <div className="w-4"></div>
          </Card.Content>
        </Card>
      </div>
    </>
  );
}
