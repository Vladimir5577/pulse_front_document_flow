import { Spinner } from '@heroui/react';
import type { ReactNode } from 'react';

export function InfoFieldRow({ isSaving, children }: { isSaving: boolean; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1">{children}</div>
      {isSaving && <Spinner aria-label="Сохранение" color="accent" size="sm" />}
    </div>
  );
}
