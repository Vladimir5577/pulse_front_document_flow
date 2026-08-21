'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';

import type { CitizenAppealFilters } from '@/types/features/citizenAppeals';

import {
  CITIZEN_APPEAL_CITY_CHOICES,
  CITIZEN_APPEAL_STATUS_CHOICES,
  CITIZEN_APPEAL_TYPE_CHOICES,
} from '../constants';

const STATUS_VALUES = new Set<string>(
  CITIZEN_APPEAL_STATUS_CHOICES.map((choice) => choice.value),
);
const CITY_VALUES = new Set<string>(
  CITIZEN_APPEAL_CITY_CHOICES.map((choice) => choice.value),
);
const TYPE_VALUES = new Set<string>(
  CITIZEN_APPEAL_TYPE_CHOICES.map((choice) => choice.value),
);

const FILTER_KEYS: (keyof CitizenAppealFilters)[] = [
  'search',
  'status',
  'city',
  'appealType',
  'dateFrom',
  'dateTo',
];

export const EMPTY_CITIZEN_APPEAL_FILTERS: CitizenAppealFilters = {
  search: '',
  status: '',
  city: '',
  appealType: '',
  dateFrom: '',
  dateTo: '',
};

export function parseCitizenAppealsPage(value: string | null): number {
  if (!value) return 1;
  const page = Number.parseInt(value, 10);
  if (!Number.isFinite(page) || page < 1) return 1;
  return page;
}

function parseChoice(value: string | null, allowed: Set<string>): string {
  if (!value || !allowed.has(value)) return '';
  return value;
}

function parseDate(value: string | null): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
  return value;
}

export function parseCitizenAppealFiltersFromUrl(
  params: URLSearchParams,
): CitizenAppealFilters {
  return {
    search: params.get('search') ?? '',
    status: parseChoice(params.get('status'), STATUS_VALUES),
    city: parseChoice(params.get('city'), CITY_VALUES),
    appealType: parseChoice(params.get('appealType'), TYPE_VALUES),
    dateFrom: parseDate(params.get('dateFrom')),
    dateTo: parseDate(params.get('dateTo')),
  };
}

function filtersEqual(a: CitizenAppealFilters, b: CitizenAppealFilters): boolean {
  return FILTER_KEYS.every((key) => a[key] === b[key]);
}

function buildCitizenAppealsListSearchParams(
  filters: CitizenAppealFilters,
  page: number,
  appealId: string | null,
): URLSearchParams {
  const params = new URLSearchParams();

  if (filters.search.trim()) params.set('search', filters.search.trim());
  if (filters.status) params.set('status', filters.status);
  if (filters.city) params.set('city', filters.city);
  if (filters.appealType) params.set('appealType', filters.appealType);
  if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
  if (filters.dateTo) params.set('dateTo', filters.dateTo);
  if (page > 1) params.set('page', String(page));
  if (appealId) params.set('appeal', appealId);

  return params;
}

export function useCitizenAppealsPageUrl() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const pageFromUrl = useMemo(
    () => parseCitizenAppealsPage(searchParams.get('page')),
    [searchParams],
  );

  const filtersFromUrl = useMemo(
    () => parseCitizenAppealFiltersFromUrl(searchParams),
    [searchParams],
  );

  const writeUrl = useCallback(
    (params: URLSearchParams) => {
      const query = params.toString();
      if (query === searchParams.toString()) return;
      window.history.pushState(null, '', query ? `${pathname}?${query}` : pathname);
    },
    [pathname, searchParams],
  );

  const setPageInUrl = useCallback(
    (page: number) => {
      const params = new URLSearchParams(searchParams.toString());
      if (page > 1) {
        params.set('page', String(page));
      } else {
        params.delete('page');
      }
      writeUrl(params);
    },
    [searchParams, writeUrl],
  );

  const setListUrl = useCallback(
    (filters: CitizenAppealFilters, page: number) => {
      const appealId = searchParams.get('appeal');
      if (
        filtersEqual(parseCitizenAppealFiltersFromUrl(searchParams), filters)
        && parseCitizenAppealsPage(searchParams.get('page')) === page
        && searchParams.get('appeal') === appealId
      ) {
        return;
      }
      writeUrl(buildCitizenAppealsListSearchParams(filters, page, appealId));
    },
    [searchParams, writeUrl],
  );

  return { pageFromUrl, filtersFromUrl, setPageInUrl, setListUrl };
}
