'use client';

import { Button, Card, Spinner, Switch } from '@heroui/react';
import { logout as logoutThunk } from '@/redux/auth/authThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import HeaderDashboard from '@/components/HeaderDashboard';
import React from 'react';
import { useTheme } from 'next-themes';
import { SunIcon, GlassesIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useAccessibility } from '@/providers/AccessibilityProvider';
import { clearUser } from '@/redux/auth/authSlice';

export default function Account() {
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

  const { setTheme } = useTheme();

  const { isLargeText, toggleLargeText } = useAccessibility();

  return (
    <>
      <HeaderDashboard title="Настройки" />
      <div className="p-2 md:p-7">
        <Card className="w-full rounded-xl md:w-xl">
          <Card.Header>
            <Card.Title className="text-xl">Профиль</Card.Title>
          </Card.Header>
          <Card.Content>
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <HugeiconsIcon icon={SunIcon} />
                <Button variant="secondary" onPress={() => setTheme('dark')}>
                  Темная тема
                </Button>
                <Button variant="secondary" onPress={() => setTheme('light')}>
                  Светлая тема
                </Button>
                <Button variant="secondary" onPress={() => setTheme('extra-light')}>
                  Супер светлая тема
                </Button>
              </div>

              <div className="flex items-center gap-2">
                <HugeiconsIcon icon={GlassesIcon} />
                <Switch isSelected={isLargeText} onChange={() => toggleLargeText()} aria-label="Режим для слабовидящих">
                  <Switch.Control>
                    <Switch.Thumb />
                  </Switch.Control>
                </Switch>
                <span className="ml-2">Режим для слабовидящих</span>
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
