import type { ReactNode } from 'react';

export function InfoFieldLabel({ children }: { children: ReactNode }) {
  return (
    <span className="text-muted mb-1.5 block text-xs font-medium tracking-wide uppercase">
      {children}
    </span>
  );
}
