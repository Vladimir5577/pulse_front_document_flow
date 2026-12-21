'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';

function parseVacanciesPage(value: string | null): number {
  if (!value) return 1;
  const page = Number.parseInt(value, 10);
  if (!Number.isFinite(page) || page < 1) return 1;
  return page;
}

export function useVacanciesPageUrl() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const pageFromUrl = useMemo(
    () => parseVacanciesPage(searchParams.get('page')),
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
      window.history.pushState(null, '', query ? `${pathname}?${query}` : pathname);
    },
    [pathname, searchParams],
  );

  return { pageFromUrl, setPageInUrl };
}
