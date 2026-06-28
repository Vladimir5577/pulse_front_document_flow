import type { ReactNode } from 'react';

export default function AnalyticsGroupLayout({ children }: { children: ReactNode }) {
  return (
    <div className="analytics-layout flex min-h-full min-w-0 flex-1 flex-col">
      {children}
    </div>
  );
}
