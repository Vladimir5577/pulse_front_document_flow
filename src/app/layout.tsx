import './globals.css';

import type { Metadata } from 'next';
import React from 'react';
import { Noto_Sans } from 'next/font/google';
import { cn } from '@/lib/utils';
import { AuthProvider } from '@/providers/AuthProvider';
import { ClientProviders } from '@/providers/ClientProviders';
import { Toaster } from '@/components/Toast';

// Интерфейс русский: без cyrillic кириллица не предзагружается и текст перестраивается.
const notoSans = Noto_Sans({ subsets: ['latin', 'cyrillic'], variable: '--font-sans' });

export const metadata: Metadata = {
  title: 'Корпоративный портал',
  description: 'Информационные системы и цифровые сервисы ГУП ДНР «Донснабкомплект»',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'Корпоративный портал',
  },
  icons: {
    icon: '/logo/logo.svg',
    apple: '/logo/apple-touch-icon.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru" suppressHydrationWarning={true} className={cn(notoSans.variable, 'font-sans')}>
      <body className="min-h-screen bg-background text-foreground">
        <ClientProviders>
          <AuthProvider>{children}</AuthProvider>
          <Toaster />
        </ClientProviders>
      </body>
    </html>
  );
}
