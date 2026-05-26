'use client';

import { Grip } from '@gravity-ui/icons';
import { forwardRef, type Ref } from 'react';

export const ColumnDragHandle = forwardRef(function ColumnDragHandle(
  { className }: { className?: string },
  ref: Ref<HTMLButtonElement>,
) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label="Переместить колонку"
      className={`text-muted hover:text-foreground flex size-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-md active:cursor-grabbing ${className ?? ''}`}
    >
      <Grip className="size-4" />
    </button>
  );
});
