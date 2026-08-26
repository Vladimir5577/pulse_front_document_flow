'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  DOCUMENTS_FILTER_DEBOUNCE_MS,
  shouldApplyTextFilter,
} from '@/features/DocumentsFlow/documentsFlowFilters';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  archiveViewFiltersSet,
  archiveViewPageSet,
  archiveViewSortSet,
  projectsArchiveViewInitialState,
} from '@/redux/projects/slices/archiveView';
import { fetchBoardArchive } from '@/redux/projects/thunks/archive';
import type { AppDispatch } from '@/redux/store';
import type {
  BoardArchiveOrder,
  BoardArchiveOrderBy,
} from '@/types/features/projects';

export type ArchiveUrlQuery = {
  title: string;
  description: string;
  dateFrom: string;
  dateTo: string;
  page: number;
  orderBy: BoardArchiveOrderBy;
  order: BoardArchiveOrder;
};

const ORDER_BY_VALUES = new Set<BoardArchiveOrderBy>([
  'title',
  'column',
  'archived_at',
  'created_at',
  'completed_at',
]);

const ORDER_VALUES = new Set<BoardArchiveOrder>(['ASC', 'DESC']);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const DEFAULT_QUERY: ArchiveUrlQuery = {
  title: projectsArchiveViewInitialState.filters.title,
  description: projectsArchiveViewInitialState.filters.description,
  dateFrom: projectsArchiveViewInitialState.filters.dateFrom,
  dateTo: projectsArchiveViewInitialState.filters.dateTo,
  page: projectsArchiveViewInitialState.page,
  orderBy: projectsArchiveViewInitialState.orderBy,
  order: projectsArchiveViewInitialState.order,
};

function parsePage(value: string | null): number {
  if (!value) return DEFAULT_QUERY.page;
  const page = Number.parseInt(value, 10);
  if (!Number.isFinite(page) || page < 1) return DEFAULT_QUERY.page;
  return page;
}

function parseDate(value: string | null): string {
  if (value && DATE_RE.test(value)) return value;
  return '';
}

function parseOrderBy(value: string | null): BoardArchiveOrderBy {
  if (value && ORDER_BY_VALUES.has(value as BoardArchiveOrderBy)) {
    return value as BoardArchiveOrderBy;
  }
  return DEFAULT_QUERY.orderBy;
}

function parseOrder(value: string | null): BoardArchiveOrder {
  const normalized = value?.toUpperCase() ?? '';
  if (ORDER_VALUES.has(normalized as BoardArchiveOrder)) {
    return normalized as BoardArchiveOrder;
  }
  return DEFAULT_QUERY.order;
}

export function parseArchiveUrl(searchParams: URLSearchParams): ArchiveUrlQuery {
  return {
    title: searchParams.get('title') ?? '',
    description: searchParams.get('description') ?? '',
    dateFrom: parseDate(searchParams.get('dateFrom')),
    dateTo: parseDate(searchParams.get('dateTo')),
    page: parsePage(searchParams.get('page')),
    orderBy: parseOrderBy(searchParams.get('order_by')),
    order: parseOrder(searchParams.get('order')),
  };
}

function buildArchiveSearchParams(query: ArchiveUrlQuery): URLSearchParams {
  const params = new URLSearchParams();

  if (query.title.trim() !== '') {
    params.set('title', query.title.trim());
  }
  if (query.description.trim() !== '') {
    params.set('description', query.description.trim());
  }
  if (query.dateFrom) {
    params.set('dateFrom', query.dateFrom);
  }
  if (query.dateTo) {
    params.set('dateTo', query.dateTo);
  }
  if (query.page > DEFAULT_QUERY.page) {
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

function isSameQuery(a: ArchiveUrlQuery, b: ArchiveUrlQuery): boolean {
  return (
    a.title === b.title &&
    a.description === b.description &&
    a.dateFrom === b.dateFrom &&
    a.dateTo === b.dateTo &&
    a.page === b.page &&
    a.orderBy === b.orderBy &&
    a.order === b.order
  );
}

function applyArchiveQueryToRedux(dispatch: AppDispatch, query: ArchiveUrlQuery) {
  dispatch(
    archiveViewFiltersSet({
      title: query.title,
      description: query.description,
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
    }),
  );
  dispatch(archiveViewSortSet({ orderBy: query.orderBy, order: query.order }));
  dispatch(archiveViewPageSet(query.page));
}

/** Пишет фильтры в URL + debounce текстовых полей. Fetch — в useArchiveUrlSync. */
export function useArchiveUrl() {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { filters, page, orderBy, order } = useAppSelector((state) => state.projects.archiveView);

  const [titleDraft, setTitleDraft] = useState(filters.title);
  const [descriptionDraft, setDescriptionDraft] = useState(filters.description);

  const reduxQuery = useMemo<ArchiveUrlQuery>(
    () => ({
      title: filters.title,
      description: filters.description,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
      page,
      orderBy,
      order,
    }),
    [filters, page, orderBy, order],
  );

  const filtersFromUrl = useMemo(
    () => parseArchiveUrl(searchParams),
    [searchParams],
  );

  const writeUrl = useCallback(
    (query: ArchiveUrlQuery) => {
      const params = buildArchiveSearchParams(query);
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
    (patch: Partial<ArchiveUrlQuery>) => {
      const next: ArchiveUrlQuery = {
        ...reduxQuery,
        ...patch,
      };

      if (isSameQuery(next, filtersFromUrl)) {
        return;
      }

      applyArchiveQueryToRedux(dispatch, next);
      writeUrl(next);
    },
    [dispatch, filtersFromUrl, reduxQuery, writeUrl],
  );

  useEffect(() => {
    setTitleDraft(filters.title);
  }, [filters.title]);

  useEffect(() => {
    setDescriptionDraft(filters.description);
  }, [filters.description]);

  useEffect(() => {
    if (!shouldApplyTextFilter(titleDraft) || titleDraft === filters.title) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      applyQuery({ title: titleDraft, page: 1 });
    }, DOCUMENTS_FILTER_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [applyQuery, filters.title, titleDraft]);

  useEffect(() => {
    if (!shouldApplyTextFilter(descriptionDraft) || descriptionDraft === filters.description) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      applyQuery({ description: descriptionDraft, page: 1 });
    }, DOCUMENTS_FILTER_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [applyQuery, filters.description, descriptionDraft]);

  const handleDateFromChange = useCallback(
    (value: string) => {
      applyQuery({ dateFrom: value, page: 1 });
    },
    [applyQuery],
  );

  const handleDateToChange = useCallback(
    (value: string) => {
      applyQuery({ dateTo: value, page: 1 });
    },
    [applyQuery],
  );

  const canResetFilters =
    titleDraft !== '' ||
    descriptionDraft !== '' ||
    filters.title !== '' ||
    filters.description !== '' ||
    filters.dateFrom !== '' ||
    filters.dateTo !== '' ||
    page !== DEFAULT_QUERY.page ||
    orderBy !== DEFAULT_QUERY.orderBy ||
    order !== DEFAULT_QUERY.order;

  const hasAppliedFilters =
    filters.title !== '' ||
    filters.description !== '' ||
    filters.dateFrom !== '' ||
    filters.dateTo !== '';

  const resetFilters = useCallback(() => {
    setTitleDraft('');
    setDescriptionDraft('');
    applyQuery({ ...DEFAULT_QUERY });
  }, [applyQuery]);

  return {
    applyQuery,
    titleDraft,
    setTitleDraft,
    descriptionDraft,
    setDescriptionDraft,
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    handleDateFromChange,
    handleDateToChange,
    canResetFilters,
    hasAppliedFilters,
    resetFilters,
  };
}

/** URL → Redux + fetch. */
export function useArchiveUrlSync(projectId: number, boardId: number) {
  const dispatch = useAppDispatch();
  const searchParams = useSearchParams();
  const { filters, page, orderBy, order } = useAppSelector((state) => state.projects.archiveView);

  const reduxQuery = useMemo<ArchiveUrlQuery>(
    () => ({
      title: filters.title,
      description: filters.description,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
      page,
      orderBy,
      order,
    }),
    [filters, page, orderBy, order],
  );

  const filtersFromUrl = useMemo(
    () => parseArchiveUrl(searchParams),
    [searchParams],
  );

  useEffect(() => {
    if (!isSameQuery(filtersFromUrl, reduxQuery)) {
      applyArchiveQueryToRedux(dispatch, filtersFromUrl);
    }

    void dispatch(
      fetchBoardArchive({
        projectId,
        boardId,
        page: filtersFromUrl.page,
        filters: {
          title: filtersFromUrl.title,
          description: filtersFromUrl.description,
          dateFrom: filtersFromUrl.dateFrom,
          dateTo: filtersFromUrl.dateTo,
        },
        orderBy: filtersFromUrl.orderBy,
        order: filtersFromUrl.order,
      }),
    );
    // Только смена URL / доски. reduxQuery намеренно не в deps — иначе цикл.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- URL is source of truth
  }, [boardId, dispatch, filtersFromUrl, projectId]);
}
