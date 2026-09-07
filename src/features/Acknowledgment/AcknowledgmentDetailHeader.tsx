import { ChevronDown } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

export function AcknowledgmentDetailHeader({
  title,
  meta,
  chips,
  leading,
  children,
}: {
  title: string;
  meta?: ReactNode;
  chips?: ReactNode;
  leading?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="border-border bg-default/90 min-w-0 w-full rounded-xl border p-3">
      <div className={cn('flex min-w-0 flex-wrap items-start gap-2', children && 'pb-3')}>
        {leading}
        <div className="flex min-w-0 grow basis-48 flex-col gap-0.5">
          <h1 className="text-foreground truncate text-base font-semibold leading-tight sm:text-lg">
            {title}
          </h1>
          {meta ? <p className="text-muted text-xs leading-snug break-words sm:text-sm">{meta}</p> : null}
        </div>
        {chips ? <div className="flex max-w-full flex-wrap gap-1">{chips}</div> : null}
      </div>
      {children}
    </div>
  );
}

export function AcknowledgmentInfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-y-0.5 border-b border-default/20 py-2 text-sm last:border-b-0 sm:grid-cols-[minmax(100px,140px)_1fr] sm:gap-x-3">
      <span className="text-muted font-medium">{label}</span>
      <span className="text-foreground break-words">{value}</span>
    </div>
  );
}

export function AcknowledgmentRequisites({
  rows,
  expanded,
  onExpandedChange,
}: {
  rows: ReadonlyArray<{ label: string; value: ReactNode }>;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
}) {
  return (
    <div className="border-border bg-default/50 w-full overflow-hidden rounded-xl border">
      <Button
        className={cn(
          'flex h-auto w-full items-center justify-between gap-2 px-3 py-2.5',
          expanded ? 'rounded-none' : 'rounded-xl',
        )}
        variant="ghost"
        onPress={() => onExpandedChange(!expanded)}
      >
        <span className="text-foreground text-sm font-medium">Реквизиты</span>
        <ChevronDown
          className={cn(
            'text-muted size-4 shrink-0 transition-transform',
            expanded ? 'rotate-180' : '',
          )}
        />
      </Button>
      {expanded ? (
        <div className="border-border border-t px-3 pb-2">
          {rows.map((row) => (
            <AcknowledgmentInfoRow key={row.label} label={row.label} value={row.value} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
