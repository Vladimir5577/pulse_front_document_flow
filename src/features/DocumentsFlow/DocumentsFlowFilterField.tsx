'use client';

import type { ReactNode } from 'react';

type DocumentsFlowFilterFieldProps = {
  label: string;
  htmlFor?: string;
  children: ReactNode;
};

/** Подпись над контролом фильтра (как в монолите — информативнее placeholder'а). */
export function DocumentsFlowFilterField({ label, htmlFor, children }: DocumentsFlowFilterFieldProps) {
  return (
    <div className="flex w-full min-w-0 flex-col gap-1">
      <label className="text-muted text-xs font-medium" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
    </div>
  );
}
