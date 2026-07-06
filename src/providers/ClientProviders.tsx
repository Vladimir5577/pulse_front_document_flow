'use client';

import React from 'react';
import { Provider } from 'react-redux';
import { store } from '@/redux/store';
import { ThemeProvider } from '@/providers/ThemeProvider';
import { AccessibilityProvider } from '@/providers/AccessibilityProvider';
import { GlassThemeStyles } from '@/providers/themeStyles/GlassThemeStyles';
import { APP_THEMES, DEFAULT_APP_THEME } from '@/lib/theme';
import { DialogProvider } from '@/components/Dialog';

export function ClientProviders({ children }: { children: React.ReactNode }) {
  return (
    <Provider store={store}>
      <ThemeProvider
        attribute="data-theme"
        defaultTheme={DEFAULT_APP_THEME}
        enableSystem
        themes={[...APP_THEMES]}
      >
        <GlassThemeStyles />
        <AccessibilityProvider>
          <DialogProvider>{children}</DialogProvider>
        </AccessibilityProvider>
      </ThemeProvider>
    </Provider>
  );
}
