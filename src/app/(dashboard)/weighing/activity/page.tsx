'use client';

import { Suspense } from 'react';

import { PolygonActivityTab } from '@/features/Polygons/PolygonActivityTab';

export default function WeighingActivityPage() {
  return (
    <Suspense fallback={null}>
      <PolygonActivityTab />
    </Suspense>
  );
}
