'use client';

import { CircleCheckFill } from '@gravity-ui/icons';
import { Skeleton } from '@heroui/react';
import Link from 'next/link';

import { cn } from '@/lib/utils';
import type { TkoFillPolygon } from '@/types/features/tkoFill';

type TkoPolygonSidebarProps = {
  polygons: TkoFillPolygon[];
  selectedPolygonId: number | null;
  loading?: boolean;
  getPolygonHref: (polygonId: number) => string;
};

export function TkoPolygonSidebar({
  polygons,
  selectedPolygonId,
  loading = false,
  getPolygonHref,
}: TkoPolygonSidebarProps) {
  const filledPolygonsCount = polygons.filter((p) => (p.filledDays ?? 0) > 0).length;

  return (
    <aside className="border-border bg-default/20 flex shrink-0 flex-col overflow-hidden rounded-xl border lg:w-64">
      <div className="border-separator flex items-center justify-between border-b px-3.5 py-2.5">
        <span className="text-foreground text-sm font-semibold">Полигоны</span>
        {polygons.length > 0 ? (
          <span
            className="text-muted font-mono text-xs tabular-nums"
            title={`Полигонов с данными за неделю: ${filledPolygonsCount} из ${polygons.length}`}
          >
            {filledPolygonsCount}/{polygons.length}
          </span>
        ) : null}
      </div>

      <div className="app-scrollbar max-h-48 overflow-y-auto p-1.5 lg:max-h-none lg:overflow-visible">
        {loading && polygons.length === 0 ? (
          <div className="space-y-1.5 p-1.5" aria-hidden>
            {Array.from({ length: 6 }).map((_, idx) => (
              <Skeleton key={idx} className="h-8 w-full rounded-lg" />
            ))}
          </div>
        ) : polygons.length === 0 ? (
          <p className="text-muted px-2.5 py-3 text-xs">Нет активных полигонов.</p>
        ) : (
          <ul className="flex flex-col gap-0.5" role="listbox" aria-label="Список полигонов">
            {polygons.map((polygon) => {
              const isSelected = polygon.id === selectedPolygonId;
              const filledDays = polygon.filledDays ?? 0;
              const isFullWeek = filledDays >= 7;

              return (
                <li key={polygon.id}>
                  <Link
                    aria-selected={isSelected}
                    className={cn(
                      'flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm no-underline transition-colors',
                      isSelected
                        ? 'bg-accent text-accent-foreground font-semibold shadow-surface'
                        : 'text-foreground hover:bg-default/50',
                    )}
                    href={getPolygonHref(polygon.id)}
                    prefetch={false}
                    role="option"
                    scroll={false}
                    onClick={(event) => {
                      if (
                        isSelected &&
                        event.button === 0 &&
                        !event.metaKey &&
                        !event.ctrlKey &&
                        !event.shiftKey &&
                        !event.altKey
                      ) {
                        event.preventDefault();
                      }
                    }}
                  >
                    <span className="min-w-0 flex-1 truncate">{polygon.name}</span>
                    {isFullWeek ? (
                      <span
                        aria-label="Заполнены все 7 дней"
                        className="inline-flex shrink-0 items-center"
                        title="Заполнены все 7 дней"
                      >
                        <CircleCheckFill
                          className={cn(
                            'size-4',
                            isSelected ? 'text-accent-foreground' : 'text-success',
                          )}
                        />
                      </span>
                    ) : filledDays > 0 ? (
                      <span
                        aria-label={`Заполнено дней: ${filledDays} из 7`}
                        className={cn(
                          'inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 font-mono text-2xs leading-none tabular-nums',
                          isSelected
                            ? 'bg-accent-foreground/20 text-accent-foreground'
                            : 'bg-success/15 text-success',
                        )}
                        title={`Заполнено дней: ${filledDays} из 7`}
                      >
                        <span
                          className={cn(
                            'size-1.5 rounded-full',
                            isSelected ? 'bg-accent-foreground' : 'bg-success',
                          )}
                        />
                        {filledDays}/7
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
