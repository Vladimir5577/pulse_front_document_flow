'use client';

import type { ReactNode } from 'react';

import { TkoFillLayout } from '@/features/TkoFill';

export default function Layout({ children }: { children: ReactNode }) {
  return <TkoFillLayout>{children}</TkoFillLayout>;
}
