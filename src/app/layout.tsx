import './globals.css';

import type { Metadata } from 'next';
import React from 'react';
import { Noto_Sans } from 'next/font/google';
import { cn } from '@/lib/utils';
import { AuthProvider } from '@/providers/AuthProvider';
import Header from '@/components/Header';
import { ClientProviders } from '@/providers/ClientProviders';
import { Toaster } from 'sonner';

const notoSans = Noto_Sans({ subsets: ['latin'],variable: '--font-sans' });

export const metadata: Metadata = {
  title: 'Корпоративный портал',
  description: 'Информационные системы и цифровые сервисы ГУП ДНР «Донснабкомплект»',
  icons: {
    icon: '/next.svg',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru"
      suppressHydrationWarning={true}
      className={cn(notoSans.variable, 'font-sans')}>
      <body className="min-h-screen bg-background text-foreground">
        <ClientProviders>
          <AuthProvider>{children}</AuthProvider>
          <Toaster
            position="top-right"
            toastOptions={{
              duration: Infinity,
              closeButton: true,
              classNames: {
                closeButton: '!absolute !top-3 !right-0 !left-auto',
              },
            }}
          />
        </ClientProviders>
      </body>
    </html>
  );
}
