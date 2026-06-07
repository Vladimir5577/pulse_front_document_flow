'use client';

import { Moon, Sun } from '@gravity-ui/icons';
import { ToggleIconed } from '@/components/ToggleIconed';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    // Render a placeholder or nothing on the server to avoid hydration mismatch
    return (
      <div className="h-9 w-[68px] rounded-full bg-content1 border border-default/40" />
    );
  }

  return (
    <ToggleIconed
      ariaLabel="Переключить тему"
      value={theme === 'dark' ? 'dark' : 'light'}
      onValueChange={(newTheme) => setTheme(newTheme)}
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
