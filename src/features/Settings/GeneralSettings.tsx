'use client';

import { Button, Spinner } from '@heroui/react';
import React from 'react';

import { BrowserNotificationsToggle } from '@/features/Settings/BrowserNotificationsToggle';
import { ChartLinesToggle } from '@/features/Settings/ChartLinesToggle';
import { ThemeFamilySelector } from '@/features/Settings/ThemeFamilySelector';
import { ThemeToggle } from '@/features/Settings/ThemeToggle';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { clearUser } from '@/redux/auth/authSlice';
import { logout as logoutThunk } from '@/redux/auth/authThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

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

export function GeneralSettings() {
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
          isDisabled={isLogoutLoading}
          type="button"
          variant="primary"
          onPress={() => void logout()}
        >
          {isLogoutLoading ? <Spinner color="current" size="sm" /> : 'Выйти'}
        </Button>
      </div>
    </div>
  );
}
