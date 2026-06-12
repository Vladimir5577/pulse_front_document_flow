'use client';

import { isDarkAppTheme, normalizeAppTheme } from '@/lib/theme';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

export default function AuthBackground() {
  const { theme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return null;
  }

  const isDark = isDarkAppTheme(normalizeAppTheme(resolvedTheme ?? theme));

  if (isDark) {
    return null;
  }

  return (
    <></>
  );
}
