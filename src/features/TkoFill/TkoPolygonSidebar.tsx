'use client';

import { Skeleton } from '@heroui/react';

import { cn } from '@/lib/utils';
import type { TkoFillPolygon } from '@/types/features/tkoFill';

type TkoPolygonSidebarProps = {
  polygons: TkoFillPolygon[];
  selectedPolygonId: number | null;
  loading?: boolean;
  onSelect: (polygonId: number) => void;
};

export function TkoPolygonSidebar({
  polygons,
  selectedPolygonId,
  loading = false,
  onSelect,
}: TkoPolygonSidebarProps) {
  return (
    <aside className="border-border bg-default/20 flex shrink-0 flex-col overflow-hidden rounded-xl border lg:w-64">
      <div className="border-separator flex items-center justify-between border-b px-3.5 py-2.5">
        <span className="text-foreground text-sm font-semibold">Полигоны</span>
        {polygons.length > 0 ? (
          <span className="text-muted font-mono text-xs tabular-nums">{polygons.length}</span>
        ) : null}
      </div>

      <div className="app-scrollbar max-h-48 overflow-y-auto p-1.5 lg:max-h-none lg:flex-1">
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
              return (
                <li key={polygon.id}>
                  <button
                    aria-selected={isSelected}
                    className={cn(
                      'w-full cursor-pointer rounded-lg px-3 py-2 text-left text-sm transition-colors',
                      isSelected
                        ? 'bg-accent text-accent-foreground font-semibold shadow-xs'
                        : 'text-foreground hover:bg-default/50',
                    )}
                    role="option"
                    type="button"
                    onClick={() => onSelect(polygon.id)}
                  >
                    <span className="block truncate">{polygon.name}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
