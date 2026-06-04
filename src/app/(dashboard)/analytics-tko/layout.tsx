'use client';

import type { ReactNode } from 'react';

export default function AnalyticsTkoLayout({ children }: { children: ReactNode }) {
  return <div className="p-2 md:p-6">{children}</div>;
}
