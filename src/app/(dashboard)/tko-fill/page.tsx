'use client';

import { Suspense } from 'react';

import { TkoFillWorkspace } from '@/features/TkoFill/TkoFillWorkspace';

export default function TkoFillPage() {
  return (
    <Suspense fallback={null}>
      <TkoFillWorkspace />
    </Suspense>
  );
}
