import type { ReactNode } from 'react';

export default function DocumentsGroupLayout({ children }: { children: ReactNode }) {
  return (
    <div className="documents-layout flex min-h-full min-w-0 flex-1 flex-col">{children}</div>
  );
}
