'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo } from 'react';

import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/config';
import { setProjectsListQuery } from '@/redux/projects/projectsSlice';
import { fetchProjectsList } from '@/redux/projects/projectsListThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type {
  ProjectsListOrder,
  ProjectsListOrderBy,
  ProjectsListStatus,
} from '@/types/features/projectsList';

export type ProjectsListUrlQuery = {
  search: string;
  status: ProjectsListStatus;
  page: number;
  orderBy: ProjectsListOrderBy;
  order: ProjectsListOrder;
};

const ORDER_BY_VALUES = new Set<ProjectsListOrderBy>([
  'name',
  'created_at',
  'members_count',
  'boards_count',
  'tasks_count',
]);

const ORDER_VALUES = new Set<ProjectsListOrder>(['ASC', 'DESC']);
const STATUS_VALUES = new Set<ProjectsListStatus>(['active', 'deleted', 'all']);

const DEFAULT_QUERY: ProjectsListUrlQuery = {
  search: '',
  status: 'active',
  page: DEFAULT_PAGE,
  orderBy: 'created_at',
  order: 'DESC',
};

function parsePage(value: string | null): number {
  if (!value) return DEFAULT_PAGE;
  const page = Number.parseInt(value, 10);
  if (!Number.isFinite(page) || page < 1) return DEFAULT_PAGE;
  return page;
}

function parseStatus(value: string | null): ProjectsListStatus {
  if (value && STATUS_VALUES.has(value as ProjectsListStatus)) {
    return value as ProjectsListStatus;
  }
  return DEFAULT_QUERY.status;
}

function parseOrderBy(value: string | null): ProjectsListOrderBy {
  if (value && ORDER_BY_VALUES.has(value as ProjectsListOrderBy)) {
    return value as ProjectsListOrderBy;
  }
  return DEFAULT_QUERY.orderBy;
}

function parseOrder(value: string | null): ProjectsListOrder {
  const normalized = value?.toUpperCase() ?? '';
  if (ORDER_VALUES.has(normalized as ProjectsListOrder)) {
    return normalized as ProjectsListOrder;
  }
  return DEFAULT_QUERY.order;
}

export function parseProjectsListUrl(searchParams: URLSearchParams): ProjectsListUrlQuery {
  return {
    search: searchParams.get('search') ?? '',
    status: parseStatus(searchParams.get('status')),
    page: parsePage(searchParams.get('page')),
    orderBy: parseOrderBy(searchParams.get('order_by')),
    order: parseOrder(searchParams.get('order')),
  };
}

function buildProjectsListSearchParams(query: ProjectsListUrlQuery): URLSearchParams {
  const params = new URLSearchParams();

  if (query.search.trim() !== '') {
    params.set('search', query.search.trim());
  }
  if (query.status !== DEFAULT_QUERY.status) {
    params.set('status', query.status);
  }
  if (query.page > DEFAULT_PAGE) {
    params.set('page', String(query.page));
  }
  if (query.orderBy !== DEFAULT_QUERY.orderBy) {
    params.set('order_by', query.orderBy);
  }
  if (query.order !== DEFAULT_QUERY.order) {
    params.set('order', query.order);
  }

  return params;
}

function isSameQuery(a: ProjectsListUrlQuery, b: ProjectsListUrlQuery): boolean {
  return (
    a.search === b.search &&
    a.status === b.status &&
    a.page === b.page &&
    a.orderBy === b.orderBy &&
    a.order === b.order
  );
}

/** Пишет фильтры в URL (без fetch). Можно вызывать из Search / Status / Table. */
export function useProjectsListUrl() {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { search, status, page, orderBy, order } = useAppSelector((state) => state.projects.list);

  const reduxQuery = useMemo<ProjectsListUrlQuery>(
    () => ({ search, status, page, orderBy, order }),
    [search, status, page, orderBy, order],
  );

  const filtersFromUrl = useMemo(
    () => parseProjectsListUrl(searchParams),
    [searchParams],
  );

  const writeUrl = useCallback(
    (query: ProjectsListUrlQuery) => {
      const params = buildProjectsListSearchParams(query);
      const next = params.toString();
      if (next === searchParams.toString()) {
        return;
      }
      // Не router.push: только query, без RSC-запроса маршрута.
      window.history.pushState(null, '', next ? `${pathname}?${next}` : pathname);
    },
    [pathname, searchParams],
  );

  const applyQuery = useCallback(
    (patch: Partial<ProjectsListUrlQuery>) => {
      const next: ProjectsListUrlQuery = {
        ...reduxQuery,
        ...patch,
      };

      if (isSameQuery(next, filtersFromUrl)) {
        return;
      }

      dispatch(
        setProjectsListQuery({
          search: next.search,
          status: next.status,
          page: next.page,
          orderBy: next.orderBy,
          order: next.order,
        }),
      );
      writeUrl(next);
    },
    [dispatch, filtersFromUrl, reduxQuery, writeUrl],
  );

  return { applyQuery, filtersFromUrl, reduxQuery };
}

/** Один раз в корне списка: URL → Redux + fetch. */
export function useProjectsListUrlSync() {
  const dispatch = useAppDispatch();
  const searchParams = useSearchParams();
  const pageSize = useAppSelector((state) => state.projects.list.pageSize);
  const { search, status, page, orderBy, order } = useAppSelector((state) => state.projects.list);

  const reduxQuery = useMemo<ProjectsListUrlQuery>(
    () => ({ search, status, page, orderBy, order }),
    [search, status, page, orderBy, order],
  );

  const filtersFromUrl = useMemo(
    () => parseProjectsListUrl(searchParams),
    [searchParams],
  );

  useEffect(() => {
    if (!isSameQuery(filtersFromUrl, reduxQuery)) {
      dispatch(
        setProjectsListQuery({
          search: filtersFromUrl.search,
          status: filtersFromUrl.status,
          page: filtersFromUrl.page,
          orderBy: filtersFromUrl.orderBy,
          order: filtersFromUrl.order,
        }),
      );
    }

    void dispatch(
      fetchProjectsList({
        search: filtersFromUrl.search,
        status: filtersFromUrl.status,
        page: filtersFromUrl.page,
        pageSize: pageSize || DEFAULT_PAGE_SIZE,
        orderBy: filtersFromUrl.orderBy,
        order: filtersFromUrl.order,
      }),
    );
    // Только смена URL. reduxQuery / pageSize намеренно не в deps — иначе цикл.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- URL is source of truth
  }, [dispatch, filtersFromUrl]);
}
