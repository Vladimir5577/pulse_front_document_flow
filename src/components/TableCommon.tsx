'use client';

import type { SortDescriptor } from '@heroui/react';
import { Table } from '@heroui/react';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

interface TableCommonProps {
  ariaLabel: string;
  children: ReactNode;
  contentClassName?: string;
  className?: string;
  sortDescriptor?: SortDescriptor;
  onSortChange?: (descriptor: SortDescriptor) => void;
}

export function TableCommon({
  ariaLabel,
  children,
  contentClassName,
  className,
  sortDescriptor,
  onSortChange,
}: TableCommonProps) {
  return (
    <Table
      variant="primary"
      className={cn(
        '!bg-accent-soft [&_thead]:!bg-transparent [&_th]:!bg-transparent [&_th]:after:!bg-accent/30',
        className,
      )}
    >
      <Table.ScrollContainer>
        <Table.Content
          aria-label={ariaLabel}
          className={cn('min-w-[640px]', contentClassName)}
          sortDescriptor={sortDescriptor}
          onSortChange={onSortChange}
        >
          {children}
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );
}