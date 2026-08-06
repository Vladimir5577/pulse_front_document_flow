'use client';

import { cn } from '@/lib/utils';

type InventoryOrgPathCellProps = {
  /** Полный путь по дереву: «Филиал / Отдел». */
  path: string | null;
  /** Имя самой организации — запасной вариант, если путь не пришёл. */
  name: string;
  className?: string;
};

const SEPARATOR = ' / ';

/**
 * Путь по дереву организаций в две строки: предки сверху мелким, сама организация снизу.
 *
 * Одной строкой не выходит: названия филиалов длиной под сотню символов, и обычная
 * обрезка с конца съедала бы как раз отдел — то, ради чего путь и показывают.
 * Полный путь остаётся в title.
 */
export function InventoryOrgPathCell({ path, name, className }: InventoryOrgPathCellProps) {
  const segments = (path ?? name).split(SEPARATOR).filter(Boolean);
  const leaf = segments.length > 0 ? segments[segments.length - 1] : name;
  const ancestors = segments.slice(0, -1).join(SEPARATOR);

  return (
    <span className={cn('flex min-w-0 flex-col', className)} title={path ?? name}>
      {ancestors ? (
        <span className="text-muted truncate text-[11px] leading-tight">{ancestors}</span>
      ) : null}
      <span className="text-foreground truncate text-sm leading-snug">{leaf}</span>
    </span>
  );
}
