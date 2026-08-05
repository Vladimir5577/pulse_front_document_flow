'use client';

import type { ReactNode } from 'react';

/**
 * Строка «подпись — значение» в карточке документа. Своя, а не из панели позиции:
 * там строки живут внутри вкладок с их отступами, здесь — в модалке.
 */
export function InventoryUpdDetailRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="border-default/20 grid grid-cols-1 gap-y-0.5 border-b py-2 text-sm last:border-b-0 sm:grid-cols-[minmax(120px,180px)_1fr] sm:gap-x-3">
      <span className="text-muted font-medium">{label}</span>
      <span className="text-foreground min-w-0 max-w-full break-words">{value}</span>
    </div>
  );
}
