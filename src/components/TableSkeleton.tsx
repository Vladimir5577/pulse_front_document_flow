'use client';

import { Skeleton } from '@heroui/react';

import { cn } from '@/lib/utils';

type TableSkeletonProps = {
  /** Строк — по размеру страницы списка, чтобы высота совпала с таблицей. */
  rows?: number;
  columns?: number;
  className?: string;
};

/** Ширины полос по колонкам: узкий номер, длинное название, дальше средние. */
const CELL_WIDTHS = ['w-12', 'w-4/5', 'w-24', 'w-20', 'w-28', 'w-16', 'w-24'];

function cellWidth(index: number) {
  return CELL_WIDTHS[index % CELL_WIDTHS.length];
}

/**
 * Скелетон первой загрузки таблицы в раскладке `Table variant="primary"`:
 * серая подложка, шапка, белая карточка строк той же высоты (`py-3` + строка `text-sm`).
 */
export function TableSkeleton({ rows = 10, columns = 4, className }: TableSkeletonProps) {
  const columnIndexes = Array.from({ length: Math.max(1, columns) }, (_, index) => index);

  return (
    <div
      aria-busy="true"
      className={cn(
        'w-full overflow-hidden rounded-[min(32px,calc(var(--radius)*2.5))] bg-surface-secondary px-1 pb-1',
        className,
      )}
    >
      <div aria-hidden="true" className="flex items-center gap-8 px-4 py-3">
        {columnIndexes.map((index) => (
          <div key={index} className={index === 1 ? 'min-w-0 flex-[2]' : 'min-w-0 flex-1'}>
            <Skeleton animationType="pulse" className="h-3 w-16 max-w-full rounded" />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="overflow-hidden rounded-[min(32px,var(--radius-2xl))] bg-surface">
        {Array.from({ length: Math.max(1, rows) }, (_, rowIndex) => (
          <div
            key={rowIndex}
            className="flex items-center gap-8 border-b border-separator-tertiary/50 px-4 py-3 last:border-b-0"
          >
            {columnIndexes.map((index) => (
              <div
                key={index}
                className={cn('flex h-5 min-w-0 items-center', index === 1 ? 'flex-[2]' : 'flex-1')}
              >
                <Skeleton
                  animationType="pulse"
                  className={cn('h-4 max-w-full rounded', cellWidth(index))}
                />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
