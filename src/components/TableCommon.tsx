'use client';

import { Table } from '@heroui/react';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

interface TableCommonProps {
  ariaLabel: string;
  children: ReactNode;
  contentClassName?: string;
  className?: string;
}

export function TableCommon({ ariaLabel, children, contentClassName, className }: TableCommonProps) {
  return (
    <Table
      variant="primary"
      className={cn(
        '!bg-accent-soft [&_thead]:!bg-transparent [&_th]:!bg-transparent [&_th]:after:!bg-accent/30',
        className,
      )}
    >
      <Table.ScrollContainer>
        <Table.Content aria-label={ariaLabel} className={cn('min-w-[640px]', contentClassName)}>
          {children}
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );
}