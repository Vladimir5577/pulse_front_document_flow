'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';

import { DEFAULT_PAGE } from '@/config';
import type {
  AnalyticsAdminMetricsFilters,
  AnalyticsAdminMetricsSort,
  AnalyticsAdminMetricsSortOrder,
} from '@/types/features/analyticsSettings';

const FILTER_KEYS: (keyof AnalyticsAdminMetricsFilters)[] = [
  'search',
  'category',
  'type',
  'isActive',
];

export const EMPTY_ANALYTICS_METRICS_FILTERS: AnalyticsAdminMetricsFilters = {
  search: '',
  category: '',
  type: '',
  isActive: '',
};

function parseMetricsPage(value: string | null): number {
  if (!value || !/^\d+$/.test(value)) return DEFAULT_PAGE;
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? page : DEFAULT_PAGE;
}

function parseIsActive(value: string | null): string {
  if (value === '1' || value === 'true') return '1';
  if (value === '0' || value === 'false') return '0';
  return '';
}

function parseMetricsFiltersFromUrl(params: URLSearchParams): AnalyticsAdminMetricsFilters {
  return {
    search: (params.get('search') ?? '').trim(),
    category: (params.get('category') ?? '').trim(),
    type: (params.get('type') ?? '').trim(),
    isActive: parseIsActive(params.get('is_active')),
  };
}

function parseMetricsSortFromUrl(params: URLSearchParams): AnalyticsAdminMetricsSort | null {
  if (params.get('sort') !== 'businessKey') return null;
  const order: AnalyticsAdminMetricsSortOrder = params.get('order') === 'desc' ? 'desc' : 'asc';
  return { column: 'businessKey', order };
}

function filtersEqual(
  a: AnalyticsAdminMetricsFilters,
  b: AnalyticsAdminMetricsFilters,
): boolean {
  return FILTER_KEYS.every((key) =>
    key === 'search' ? a.search.trim() === b.search.trim() : a[key] === b[key],
  );
}

function sortEqual(
  a: AnalyticsAdminMetricsSort | null,
  b: AnalyticsAdminMetricsSort | null,
): boolean {
  return a?.column === b?.column && a?.order === b?.order;
}

function buildMetricsListSearchParams(
  filters: AnalyticsAdminMetricsFilters,
  page: number,
  sort: AnalyticsAdminMetricsSort | null,
): URLSearchParams {
  const params = new URLSearchParams();

  if (filters.search.trim()) params.set('search', filters.search.trim());
  if (filters.category) params.set('category', filters.category);
  if (filters.type) params.set('type', filters.type);
  if (filters.isActive !== '') params.set('is_active', filters.isActive);
  if (sort) {
    params.set('sort', sort.column);
    params.set('order', sort.order);
  }
  if (page > DEFAULT_PAGE) params.set('page', String(page));

  return params;
}

export function useAnalyticsMetricsPageUrl() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();

  const pageFromUrl = useMemo(
    () => parseMetricsPage(new URLSearchParams(queryString).get('page')),
    [queryString],
  );

  const filtersFromUrl = useMemo(
    () => parseMetricsFiltersFromUrl(new URLSearchParams(queryString)),
    [queryString],
  );

  const sortFromUrl = useMemo(
    () => parseMetricsSortFromUrl(new URLSearchParams(queryString)),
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

  const setSortInUrl = useCallback(
    (sort: AnalyticsAdminMetricsSort | null) => {
      const params = new URLSearchParams(queryString);
      params.delete('sort');
      params.delete('order');
      params.delete('page');
      if (sort) {
        params.set('sort', sort.column);
        params.set('order', sort.order);
      }
      writeUrl(params);
    },
    [queryString, writeUrl],
  );

  const setListUrl = useCallback(
    (
      filters: AnalyticsAdminMetricsFilters,
      page: number,
      sortOverride?: AnalyticsAdminMetricsSort | null,
    ) => {
      const currentParams = new URLSearchParams(queryString);
      const currentSort = parseMetricsSortFromUrl(currentParams);
      const nextSort = sortOverride !== undefined ? sortOverride : currentSort;
      if (
        filtersEqual(parseMetricsFiltersFromUrl(currentParams), filters)
        && sortEqual(currentSort, nextSort)
        && parseMetricsPage(currentParams.get('page')) === page
      ) {
        return;
      }
      writeUrl(buildMetricsListSearchParams(filters, page, nextSort));
    },
    [queryString, writeUrl],
  );

  return {
    pageFromUrl,
    filtersFromUrl,
    sortFromUrl,
    setPageInUrl,
    setSortInUrl,
    setListUrl,
  };
}
