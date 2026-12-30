'use client';

import type { ReactNode } from 'react';

import { PolygonsLayout } from '@/features/Polygons';

export default function Layout({ children }: { children: ReactNode }) {
  return <PolygonsLayout>{children}</PolygonsLayout>;
}
