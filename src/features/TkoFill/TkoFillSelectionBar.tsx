'use client';

import { Pencil } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import type { RefObject } from 'react';

import { pluralize } from './utils';

type TkoFillSelectionBarProps = {
  selectedCount: number;
  editButtonRef?: RefObject<HTMLButtonElement | null>;
  onClear: () => void;
  onEdit: () => void;
};

export function TkoFillSelectionBar({
  selectedCount,
  editButtonRef,
  onClear,
  onEdit,
}: TkoFillSelectionBarProps) {
  if (selectedCount <= 0) return null;

  return (
    <div className="border-accent/30 bg-accent/5 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2">
      <div className="flex min-w-0 items-center gap-2">
        <span
          aria-hidden="true"
          className="bg-accent text-accent-foreground inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-md px-1.5 font-mono text-xs font-semibold tabular-nums"
        >
          {selectedCount}
        </span>
        <span className="text-foreground truncate text-sm font-medium" role="status" aria-live="polite">
          Выбрано: {pluralize(selectedCount, ['строка', 'строки', 'строк'])}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Button size="sm" type="button" variant="ghost" onPress={onClear}>
          Отменить выделение
        </Button>
        <Button
          ref={editButtonRef}
          size="sm"
          type="button"
          variant="primary"
          onPress={onEdit}
        >
          <Pencil className="size-4" />
          Редактировать {pluralize(selectedCount, ['строку', 'строки', 'строк'])}
        </Button>
      </div>
    </div>
  );
}
