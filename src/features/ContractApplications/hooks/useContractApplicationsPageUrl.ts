'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';

import type { ContractApplicationFilters } from '@/types/features/contractApplications';

import {
  CONTRACT_APPLICATION_CONSUMER_TYPE_CHOICES,
  CONTRACT_APPLICATION_STATUS_CHOICES,
} from '../constants';

const STATUS_VALUES = new Set<string>(
  CONTRACT_APPLICATION_STATUS_CHOICES.map((choice) => choice.value),
);
const CONSUMER_TYPE_VALUES = new Set<string>(
  CONTRACT_APPLICATION_CONSUMER_TYPE_CHOICES.map((choice) => choice.value),
);

const FILTER_KEYS: (keyof ContractApplicationFilters)[] = [
  'search',
  'status',
  'consumerType',
  'dateFrom',
  'dateTo',
];

export const EMPTY_CONTRACT_APPLICATION_FILTERS: ContractApplicationFilters = {
  search: '',
  status: '',
  consumerType: '',
  dateFrom: '',
  dateTo: '',
};

export function parseContractApplicationsPage(value: string | null): number {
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

export function parseContractApplicationFiltersFromUrl(
  params: URLSearchParams,
): ContractApplicationFilters {
  return {
    search: params.get('search') ?? '',
    status: parseChoice(params.get('status'), STATUS_VALUES),
    consumerType: parseChoice(params.get('consumerType'), CONSUMER_TYPE_VALUES),
    dateFrom: parseDate(params.get('dateFrom')),
    dateTo: parseDate(params.get('dateTo')),
  };
}

function filtersEqual(
  a: ContractApplicationFilters,
  b: ContractApplicationFilters,
): boolean {
  return FILTER_KEYS.every((key) => a[key] === b[key]);
}

function buildContractApplicationsListSearchParams(
  filters: ContractApplicationFilters,
  page: number,
  applicationId: string | null,
): URLSearchParams {
  const params = new URLSearchParams();

  if (filters.search.trim()) params.set('search', filters.search.trim());
  if (filters.status) params.set('status', filters.status);
  if (filters.consumerType) params.set('consumerType', filters.consumerType);
  if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
  if (filters.dateTo) params.set('dateTo', filters.dateTo);
  if (page > 1) params.set('page', String(page));
  if (applicationId) params.set('application', applicationId);

  return params;
}

export function useContractApplicationsPageUrl() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const pageFromUrl = useMemo(
    () => parseContractApplicationsPage(searchParams.get('page')),
    [searchParams],
  );

  const filtersFromUrl = useMemo(
    () => parseContractApplicationFiltersFromUrl(searchParams),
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
    (filters: ContractApplicationFilters, page: number) => {
      const applicationId = searchParams.get('application');
      if (
        filtersEqual(parseContractApplicationFiltersFromUrl(searchParams), filters)
        && parseContractApplicationsPage(searchParams.get('page')) === page
        && searchParams.get('application') === applicationId
      ) {
        return;
      }
      writeUrl(
        buildContractApplicationsListSearchParams(filters, page, applicationId),
      );
    },
    [searchParams, writeUrl],
  );

  return { pageFromUrl, filtersFromUrl, setPageInUrl, setListUrl };
}
