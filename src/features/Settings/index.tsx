'use client';

import { Button, Card, Spinner, Tabs } from '@heroui/react';
import { logout as logoutThunk } from '@/redux/auth/authThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { ThemeToggle } from '@/features/Settings/ThemeToggle';
import { ThemeFamilySelector } from '@/features/Settings/ThemeFamilySelector';
import { cn } from '@/lib/utils';
import React from 'react';
import { clearUser } from '@/redux/auth/authSlice';
import { ChartLinesToggle } from '@/features/Settings/ChartLinesToggle';
import { ProfileSettingsForm } from '@/features/Settings/ProfileSettingsForm';

export default function Settings() {
  const dispatch = useAppDispatch();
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
    <div className="p-2 md:p-7">
      <Card className="w-full rounded-xl md:w-xl">
        <Card.Header>
          <Card.Title className="text-xl">Настройки</Card.Title>
        </Card.Header>
        <Card.Content>
          <Tabs defaultSelectedKey="basic" className="w-full" variant="secondary">
            <Tabs.ListContainer className="px-0">
              <Tabs.List aria-label="Разделы настроек">
                <Tabs.Tab id="basic">
                  Основные
                  <Tabs.Indicator />
                </Tabs.Tab>
                <Tabs.Tab id="profile">
                  Профиль
                  <Tabs.Indicator />
                </Tabs.Tab>
              </Tabs.List>
            </Tabs.ListContainer>

            <Tabs.Panel id="basic" className="pt-4">
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className={cn('text-sm font-medium')}>Тема</span>
                    <ThemeToggle />
                  </div>
                  <div className="flex flex-col gap-2">
                    <span className={cn('text-sm font-medium')}>Стиль</span>
                    <ThemeFamilySelector />
                  </div>
                  <div className="flex flex-col gap-2">
                    <span className={cn('text-sm font-medium')}>Линии графиков</span>
                    <ChartLinesToggle />
                  </div>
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
            </Tabs.Panel>

            <Tabs.Panel id="profile" className="pt-4">
              <ProfileSettingsForm />
            </Tabs.Panel>
          </Tabs>
          <div className="w-4"></div>
        </Card.Content>
      </Card>
    </div>
  );
}
