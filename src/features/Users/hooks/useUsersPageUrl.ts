'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo } from 'react';

import { DEFAULT_PAGE } from '@/config';
import type { UsersListFilters } from '@/types/features/users';

const FILTER_KEYS: (keyof UsersListFilters)[] = [
  'search',
  'organizationId',
  'roleId',
];

export const EMPTY_USERS_FILTERS: UsersListFilters = {
  search: '',
  organizationId: null,
  roleId: null,
};

let lastUsersListQuery = '';

/** Ссылка назад на `/users` с последними фильтрами текущего визита (чистый URL профиля без `?from=`). */
export function getUsersBackHref(): string {
  return lastUsersListQuery ? `/users?${lastUsersListQuery}` : '/users';
}

function parsePositiveInt(value: string | null): number | null {
  if (!value || !/^\d+$/.test(value)) return null;
  const num = Number(value);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

function parseUsersPage(value: string | null): number {
  return parsePositiveInt(value) ?? DEFAULT_PAGE;
}

function parseUsersFiltersFromUrl(params: URLSearchParams): UsersListFilters {
  return {
    search: params.get('search') ?? '',
    organizationId: parsePositiveInt(params.get('organization_id')),
    roleId: parsePositiveInt(params.get('role_id')),
  };
}

function filtersEqual(a: UsersListFilters, b: UsersListFilters): boolean {
  return FILTER_KEYS.every((key) => a[key] === b[key]);
}

function buildUsersListSearchParams(
  filters: UsersListFilters,
  page: number,
): URLSearchParams {
  const params = new URLSearchParams();

  if (filters.search.trim()) params.set('search', filters.search.trim());
  if (filters.organizationId !== null) {
    params.set('organization_id', String(filters.organizationId));
  }
  if (filters.roleId !== null) params.set('role_id', String(filters.roleId));
  if (page > DEFAULT_PAGE) params.set('page', String(page));

  return params;
}

export function useUsersPageUrl() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();

  const { pageFromUrl, filtersFromUrl } = useMemo(() => {
    const params = new URLSearchParams(queryString);
    return {
      pageFromUrl: parseUsersPage(params.get('page')),
      filtersFromUrl: parseUsersFiltersFromUrl(params),
    };
  }, [queryString]);

  useEffect(() => {
    lastUsersListQuery = queryString;
  }, [queryString]);

  const writeUrl = useCallback(
    (params: URLSearchParams) => {
      const query = params.toString();
      if (query === queryString) return;
      lastUsersListQuery = query;
      window.history.pushState(null, '', query ? `${pathname}?${query}` : pathname);
    },
    [pathname, queryString],
  );

  const setPageInUrl = useCallback(
    (page: number) => {
      const params = new URLSearchParams(queryString);
      if (page > DEFAULT_PAGE) {
        params.set('page', String(page));
      } else {
        params.delete('page');
      }
      writeUrl(params);
    },
    [queryString, writeUrl],
  );

  const setListUrl = useCallback(
    (filters: UsersListFilters, page: number) => {
      if (filtersEqual(filtersFromUrl, filters) && pageFromUrl === page) {
        return;
      }
      writeUrl(buildUsersListSearchParams(filters, page));
    },
    [filtersFromUrl, pageFromUrl, writeUrl],
  );

  return { pageFromUrl, filtersFromUrl, setPageInUrl, setListUrl };
}
