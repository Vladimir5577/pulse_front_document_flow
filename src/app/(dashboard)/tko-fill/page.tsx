'use client';

import { Suspense } from 'react';

import { TkoFillTab } from '@/features/TkoFill/TkoFillTab';

export default function TkoFillPage() {
  return (
    <Suspense fallback={null}>
      <TkoFillTab />
    </Suspense>
  );
}
