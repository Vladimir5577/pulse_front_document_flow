'use client';

import { Alert, Button, Card, Spinner, Tabs } from '@heroui/react';
import { selectMustChangePassword } from '@/redux/auth/authSelector';
import { logout as logoutThunk } from '@/redux/auth/authThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { ThemeToggle } from '@/features/Settings/ThemeToggle';
import { ThemeFamilySelector } from '@/features/Settings/ThemeFamilySelector';
import React from 'react';
import { clearUser } from '@/redux/auth/authSlice';
import { BrowserNotificationsToggle } from '@/features/Settings/BrowserNotificationsToggle';
import { ChartLinesToggle } from '@/features/Settings/ChartLinesToggle';
import { ProfileSettingsForm } from '@/features/Settings/ProfileSettingsForm';

interface SettingsFieldProps {
  label: string;
  children: React.ReactNode;
  htmlFor?: string;
}

function SettingsField({ label, children, htmlFor }: SettingsFieldProps) {
  return (
    <div className="grid gap-2 sm:grid-cols-[7.5rem_minmax(0,1fr)] sm:items-center sm:gap-x-3">
      <label className="text-sm font-medium text-foreground" htmlFor={htmlFor}>
        {label}
      </label>
      <div className="flex min-w-0 w-full justify-end">{children}</div>
    </div>
  );
}

export default function Settings() {
  const dispatch = useAppDispatch();
  const refreshToken = useAppSelector((state) => state.auth.refreshToken);
  const isRefreshTokenInFlight = useAppSelector((state) => state.auth.isRefreshTokenInFlight);
  const mustChangePassword = useAppSelector(selectMustChangePassword);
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
    <main className="box-border flex w-full justify-center px-4 py-6 sm:px-6 sm:py-10">
      <Card className="settings-panel glass-panel w-full max-w-xl shrink-0 rounded-xl border border-separator shadow-sm">
        <Card.Content>
          {mustChangePassword ? (
            <div className="flex flex-col gap-5">
              <Alert status="warning">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>Необходимо сменить пароль</Alert.Title>
                  <Alert.Description>
                    Сейчас используется простой пароль. Задайте новый, чтобы продолжить работу.
                    Выйти из системы можно без смены пароля.
                  </Alert.Description>
                </Alert.Content>
              </Alert>
              <ProfileSettingsForm passwordRequired />
              <div className="flex justify-end">
                <Button
                  className="w-[9.375rem] font-semibold"
                  isDisabled={isLogoutLoading || isRefreshTokenInFlight}
                  type="button"
                  variant="tertiary"
                  onPress={() => void logout()}
                >
                  {isLogoutLoading ? <Spinner color="current" size="sm" /> : 'Выйти'}
                </Button>
              </div>
            </div>
          ) : (
          <Tabs className="w-full" defaultSelectedKey="basic" variant="secondary">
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

            <Tabs.Panel className="pt-5" id="basic">
              <div className="flex flex-col gap-6">
                <div className="grid gap-5">
                  <SettingsField label="Тема">
                    <ThemeToggle />
                  </SettingsField>
                  <SettingsField label="Стиль">
                    <ThemeFamilySelector />
                  </SettingsField>
                  <SettingsField label="Линии графиков">
                    <ChartLinesToggle />
                  </SettingsField>
                  <SettingsField label="Уведомления браузера">
                    <BrowserNotificationsToggle />
                  </SettingsField>
                </div>

                <div className="flex justify-end">
                  <Button
                    className="w-[9.375rem] font-semibold"
                    isDisabled={isLogoutLoading || isRefreshTokenInFlight}
                    type="button"
                    variant="primary"
                    onPress={() => void logout()}
                  >
                    {isLogoutLoading ? <Spinner color="current" size="sm" /> : 'Выйти'}
                  </Button>
                </div>
              </div>
            </Tabs.Panel>

            <Tabs.Panel className="pt-5" id="profile">
              <ProfileSettingsForm />
            </Tabs.Panel>
          </Tabs>
          )}
        </Card.Content>
      </Card>
    </main>
  );
}
