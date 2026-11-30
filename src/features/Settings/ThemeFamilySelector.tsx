'use client';

import { Button } from '@heroui/react';
import {
  composeAppTheme,
  normalizeAppTheme,
  parseAppTheme,
  THEME_FAMILIES,
  THEME_FAMILY_LABELS,
  type ThemeFamily,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

export function ThemeFamilySelector() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <div className="ml-auto h-7 w-48 rounded-md bg-default/40" />;
  }

  const activeTheme = normalizeAppTheme(resolvedTheme ?? theme);
  const { family, mode } = parseAppTheme(activeTheme);

  const setFamily = (nextFamily: ThemeFamily) => {
    setTheme(composeAppTheme(nextFamily, mode));
  };

  return (
    <div role="group" aria-label="Стиль оформления" className="grid max-w-full grid-cols-2 gap-1">
      {THEME_FAMILIES.map((item) => (
        <Button
          key={item}
          type="button"
          size="sm"
          aria-pressed={family === item}
          variant={family === item ? 'secondary' : 'ghost'}
          className={cn('h-8 w-full px-2 text-xs', family !== item && 'text-muted')}
          onPress={() => setFamily(item)}
        >
          {THEME_FAMILY_LABELS[item]}
        </Button>
      ))}
    </div>
  );
}
