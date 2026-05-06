'use client';

import React from 'react';
import { Provider } from 'react-redux';
import { store } from '@/redux/store';
import { ThemeProvider } from '@/providers/ThemeProvider';
import { AccessibilityProvider } from '@/providers/AccessibilityProvider';

export function ClientProviders({ children }: { children: React.ReactNode }) {
  return (
    <Provider store={store}>
      <ThemeProvider
        attribute="class"
        defaultTheme="light"
        enableSystem
        themes={['light', 'dark', 'extra-light']}
      >
        <AccessibilityProvider>
          {children}
        </AccessibilityProvider>
      </ThemeProvider>
    </Provider>
  );
}
