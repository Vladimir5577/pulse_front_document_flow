'use client';

import { Moon, Sun } from '@gravity-ui/icons';
import { Button } from '@heroui/react';

import { useTheme } from 'next-themes';

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <Button
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      className="h-9 min-w-0 rounded-full px-1"
      size="sm"
      variant="tertiary"
      onPress={() => setTheme(isDark ? 'light' : 'dark') }
    >
      <span className="bg-content1 relative flex h-7 w-14 items-center rounded-full border border-default/40 px-1">
        <span
          className={`bg-background absolute top-1/2 size-5 -translate-y-1/2 rounded-full shadow-sm transition-transform ${
            isDark ? 'translate-x-7' : 'translate-x-0'
          }`}
        />
        <span className="relative z-10 flex w-full items-center justify-between px-0.5">
          <Sun className="text-warning size-3.5" />
          <Moon className="text-primary size-3.5" />
        </span>
      </span>
    </Button>
  );
}
