'use client';

import { Moon, Sun } from '@gravity-ui/icons';
import { ToggleIconed } from '@/components/ToggleIconed';
import { composeAppTheme, isDarkAppTheme, normalizeAppTheme, parseAppTheme } from '@/lib/theme';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

export function ThemeToggle() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="ml-auto h-9 w-[68px] rounded-full border border-default/40 bg-content1" />
    );
  }

  const activeTheme = normalizeAppTheme(resolvedTheme ?? theme);
  const { family } = parseAppTheme(activeTheme);
  const isDark = isDarkAppTheme(activeTheme);

  return (
    <ToggleIconed
      ariaLabel="Переключить тему"
      value={isDark ? 'dark' : 'light'}
      onValueChange={(newMode) => {
        setTheme(composeAppTheme(family, newMode as 'light' | 'dark'));
      }}
      options={[
        {
          value: 'light',
          icon: Sun,
          tooltip: 'Светлая тема',
        },
        {
          value: 'dark',
          icon: Moon,
          tooltip: 'Темная тема',
        },
      ]}
    />
  );
}
