'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';

import { DEFAULT_PAGE } from '@/config';
import type {
  AnalyticsReportListFilters,
  AnalyticsReportStatus,
} from '@/types/features/analyticsReports';

const FILTER_KEYS: (keyof AnalyticsReportListFilters)[] = ['boardId', 'status'];

export const EMPTY_ANALYTICS_REPORT_FILTERS: AnalyticsReportListFilters = {
  boardId: null,
  status: '',
};

function parsePositiveInt(value: string | null): number | null {
  if (!value || !/^\d+$/.test(value)) return null;
  const num = Number(value);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

function parseReportsPage(value: string | null): number {
  return parsePositiveInt(value) ?? DEFAULT_PAGE;
}

function parseStatus(value: string | null): AnalyticsReportStatus | '' {
  return value === 'draft' || value === 'confirmed' ? value : '';
}

function parseReportsFiltersFromUrl(params: URLSearchParams): AnalyticsReportListFilters {
  return {
    boardId: parsePositiveInt(params.get('board_id')),
    status: parseStatus(params.get('status')),
  };
}

function filtersEqual(a: AnalyticsReportListFilters, b: AnalyticsReportListFilters): boolean {
  return FILTER_KEYS.every((key) => a[key] === b[key]);
}

function buildReportsListSearchParams(
  filters: AnalyticsReportListFilters,
  page: number,
): URLSearchParams {
  const params = new URLSearchParams();

  if (filters.boardId !== null) params.set('board_id', String(filters.boardId));
  if (filters.status) params.set('status', filters.status);
  if (page > DEFAULT_PAGE) params.set('page', String(page));

  return params;
}

export function useAnalyticsReportsPageUrl() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();

  const pageFromUrl = useMemo(
    () => parseReportsPage(new URLSearchParams(queryString).get('page')),
    [queryString],
  );

  const filtersFromUrl = useMemo(
    () => parseReportsFiltersFromUrl(new URLSearchParams(queryString)),
    [queryString],
  );

  const writeUrl = useCallback(
    (params: URLSearchParams, replace = false) => {
      const query = params.toString();
      if (query === queryString) return;
      const nextUrl = query ? `${pathname}?${query}` : pathname;
      // Не router.push: только query, без RSC-запроса маршрута.
      if (replace) {
        window.history.replaceState(null, '', nextUrl);
      } else {
        window.history.pushState(null, '', nextUrl);
      }
    },
    [pathname, queryString],
  );

  const setPageInUrl = useCallback(
    (page: number, replace = false) => {
      const params = new URLSearchParams(queryString);
      if (page > DEFAULT_PAGE) {
        params.set('page', String(page));
      } else {
        params.delete('page');
      }
      writeUrl(params, replace);
    },
    [queryString, writeUrl],
  );

  const setListUrl = useCallback(
    (filters: AnalyticsReportListFilters, page: number) => {
      const currentParams = new URLSearchParams(queryString);
      if (
        filtersEqual(parseReportsFiltersFromUrl(currentParams), filters)
        && parseReportsPage(currentParams.get('page')) === page
      ) {
        return;
      }
      writeUrl(buildReportsListSearchParams(filters, page));
    },
    [queryString, writeUrl],
  );

  return { pageFromUrl, filtersFromUrl, setPageInUrl, setListUrl };
}
