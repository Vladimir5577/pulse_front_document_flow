'use client';

import { ArrowDown, ArrowUp } from '@gravity-ui/icons';

interface UsersTableSortColumnHeaderProps {
  label: string;
  sortDirection?: 'ascending' | 'descending';
}

export function UsersTableSortColumnHeader({
  label,
  sortDirection,
}: UsersTableSortColumnHeaderProps) {
  return (
    <span className="text-accent inline-flex items-center gap-1">
      <span>{label}</span>
      {sortDirection === 'ascending' ? (
        <ArrowUp className="size-3.5 shrink-0" aria-hidden />
      ) : null}
      {sortDirection === 'descending' ? (
        <ArrowDown className="size-3.5 shrink-0" aria-hidden />
      ) : null}
    </span>
  );
}
