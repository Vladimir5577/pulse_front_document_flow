'use client';

import { ArrowDown, ArrowUp } from '@gravity-ui/icons';

export function TasksSortHeader({
  label,
  sortDirection,
}: {
  label: string;
  sortDirection?: 'ascending' | 'descending';
}) {
  return (
    <span className="text-accent inline-flex items-center gap-1">
      <span>{label}</span>
      {sortDirection === 'ascending' ? <ArrowUp className="size-3.5 shrink-0" aria-hidden /> : null}
      {sortDirection === 'descending' ? <ArrowDown className="size-3.5 shrink-0" aria-hidden /> : null}
    </span>
  );
}
