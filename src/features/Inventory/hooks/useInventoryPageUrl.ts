'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';

export function parseInventoryPage(value: string | null): number {
  if (!value) return 1;
  const page = Number.parseInt(value, 10);
  if (!Number.isFinite(page) || page < 1) return 1;
  return page;
}

export function useInventoryPageUrl() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const pageFromUrl = useMemo(
    () => parseInventoryPage(searchParams.get('page')),
    [searchParams],
  );

  const setPageInUrl = useCallback(
    (page: number) => {
      const params = new URLSearchParams(searchParams.toString());
      if (page > 1) {
        params.set('page', String(page));
      } else {
        params.delete('page');
      }
      const query = params.toString();
      if (query === searchParams.toString()) return;
      // Смена страницы — тоже правка адреса, а не переход: router.push тянул бы
      // RSC-пейлоад маршрута на каждый клик по пагинации.
      window.history.pushState(null, '', query ? `${pathname}?${query}` : pathname);
    },
    [pathname, searchParams],
  );

  return { pageFromUrl, setPageInUrl };
}
