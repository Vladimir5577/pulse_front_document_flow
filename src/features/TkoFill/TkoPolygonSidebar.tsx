'use client';

import { ChevronDown, CircleCheckFill } from '@gravity-ui/icons';
import { Popover, SearchField, Skeleton } from '@heroui/react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

import { cn } from '@/lib/utils';
import type { TkoFillPolygon } from '@/types/features/tkoFill';

type TkoPolygonSidebarProps = {
  polygons: TkoFillPolygon[];
  selectedPolygonId: number | null;
  loading?: boolean;
  getPolygonHref: (polygonId: number) => string;
};

function PolygonListSkeleton() {
  return (
    <div className="space-y-1.5 p-1.5" aria-hidden>
      {Array.from({ length: 6 }).map((_, idx) => (
        <Skeleton key={idx} className="h-8 w-full rounded-lg" />
      ))}
    </div>
  );
}

export function TkoPolygonSidebar({
  polygons,
  selectedPolygonId,
  loading = false,
  getPolygonHref,
}: TkoPolygonSidebarProps) {
  const [search, setSearch] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);

  const filledPolygonsCount = polygons.filter((p) => (p.filledDays ?? 0) > 0).length;

  const filteredPolygons = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return polygons;
    return polygons.filter((polygon) => polygon.name.toLowerCase().includes(query));
  }, [polygons, search]);

  const selectedPolygon = useMemo(
    () => polygons.find((polygon) => polygon.id === selectedPolygonId) ?? null,
    [polygons, selectedPolygonId],
  );

  useEffect(() => {
    setMobileOpen(false);
  }, [selectedPolygonId]);

  const searchField = (
    <SearchField
      aria-label="Поиск полигона"
      className="w-full"
      value={search}
      variant="primary"
      onChange={setSearch}
    >
      <SearchField.Group className="w-full">
        <SearchField.SearchIcon />
        <SearchField.Input className="w-full" placeholder="Поиск полигона" />
        <SearchField.ClearButton />
      </SearchField.Group>
    </SearchField>
  );

  const polygonList = (
    <>
      {loading && polygons.length === 0 ? (
        <PolygonListSkeleton />
      ) : polygons.length === 0 ? (
        <p className="text-muted px-2.5 py-3 text-xs">Нет активных полигонов.</p>
      ) : filteredPolygons.length === 0 ? (
        <p className="text-muted px-2.5 py-3 text-xs">Полигоны не найдены.</p>
      ) : (
        <ul className="flex flex-col gap-0.5" role="listbox" aria-label="Список полигонов">
          {filteredPolygons.map((polygon) => {
            const isSelected = polygon.id === selectedPolygonId;
            const filledDays = polygon.filledDays ?? 0;
            const isFullWeek = filledDays >= 7;

            return (
              <li key={polygon.id}>
                <Link
                  aria-selected={isSelected}
                  className={cn(
                    'flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] leading-tight no-underline transition-colors',
                    isSelected
                      ? 'bg-accent text-accent-foreground font-semibold shadow-xs'
                      : 'text-foreground hover:bg-default/50',
                  )}
                  href={getPolygonHref(polygon.id)}
                  prefetch={false}
                  role="option"
                  scroll={false}
                  title={polygon.name}
                  onClick={(event) => {
                    setMobileOpen(false);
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
                        'inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 font-mono text-[11px] leading-none tabular-nums',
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
    </>
  );

  return (
    <>
      <aside className="border-border bg-default/20 hidden min-h-0 w-60 shrink-0 flex-col overflow-hidden rounded-xl border xl:flex">
        <div className="border-separator flex shrink-0 items-center justify-between border-b px-3 py-2">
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

        <div className="border-separator shrink-0 border-b p-2">{searchField}</div>

        <div className="app-scrollbar min-h-0 flex-1 overflow-y-auto p-1.5">{polygonList}</div>
      </aside>

      <div className="shrink-0 xl:hidden">
        <Popover isOpen={mobileOpen} onOpenChange={setMobileOpen}>
          <Popover.Trigger
            aria-label="Выбрать полигон"
            className="border-border bg-default/20 hover:bg-default/40 flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          >
            <span className="min-w-0 flex-1">
              <span className="text-muted block text-[11px] font-medium tracking-wide uppercase">
                Полигон
              </span>
              <span className="text-foreground block truncate text-sm font-semibold">
                {selectedPolygon?.name ?? 'Выберите полигон'}
              </span>
            </span>
            {selectedPolygon && (selectedPolygon.filledDays ?? 0) >= 7 ? (
              <CircleCheckFill
                aria-label="Заполнены все 7 дней"
                className="text-success size-4 shrink-0"
              />
            ) : null}
            <ChevronDown
              aria-hidden="true"
              className={cn(
                'text-muted size-4 shrink-0 transition-transform',
                mobileOpen && 'rotate-180',
              )}
            />
          </Popover.Trigger>
          <Popover.Content
            className="w-[min(92vw,380px)] rounded-xl p-2"
            placement="bottom start"
          >
            <Popover.Dialog className="flex max-h-[65vh] flex-col gap-2 overflow-hidden p-1">
              {searchField}
              <div className="app-scrollbar min-h-0 flex-1 overflow-y-auto">{polygonList}</div>
            </Popover.Dialog>
          </Popover.Content>
        </Popover>
      </div>
    </>
  );
}
