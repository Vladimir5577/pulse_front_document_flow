'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';

import { ALL_VOICEMAIL_MAILBOXES, VOICEMAIL_STATUS_CHOICES } from '../constants';

const STATUS_VALUES = new Set<string>(
  VOICEMAIL_STATUS_CHOICES.map((choice) => choice.value),
);

export type VoicemailListFilters = {
  search: string;
  status: string;
  mailbox: string;
  dateFrom: string;
  dateTo: string;
};

const FILTER_KEYS: (keyof VoicemailListFilters)[] = [
  'search',
  'status',
  'mailbox',
  'dateFrom',
  'dateTo',
];

export const EMPTY_VOICEMAIL_FILTERS: VoicemailListFilters = {
  search: '',
  status: '',
  mailbox: '',
  dateFrom: '',
  dateTo: '',
};

export function parseVoicemailPage(value: string | null): number {
  if (!value) return 1;
  const page = Number.parseInt(value, 10);
  if (!Number.isFinite(page) || page < 1) return 1;
  return page;
}

export function parseVoicemailMessageId(value: string | null): number | null {
  if (!value) return null;
  const id = Number.parseInt(value, 10);
  if (!Number.isFinite(id) || id <= 0) return null;
  return id;
}

function parseChoice(value: string | null, allowed: Set<string>): string {
  if (!value || !allowed.has(value)) return '';
  return value;
}

function parseDate(value: string | null): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
  return value;
}

function parseMailbox(value: string | null): string {
  if (!value || value === ALL_VOICEMAIL_MAILBOXES) return '';
  return value;
}

export function parseVoicemailFiltersFromUrl(
  params: URLSearchParams,
): VoicemailListFilters {
  return {
    search: params.get('search') ?? '',
    status: parseChoice(params.get('status'), STATUS_VALUES),
    mailbox: parseMailbox(params.get('mailbox')),
    dateFrom: parseDate(params.get('dateFrom')),
    dateTo: parseDate(params.get('dateTo')),
  };
}

function filtersEqual(a: VoicemailListFilters, b: VoicemailListFilters): boolean {
  return FILTER_KEYS.every((key) => a[key] === b[key]);
}

function buildVoicemailListSearchParams(
  filters: VoicemailListFilters,
  page: number,
  messageId: string | null,
): URLSearchParams {
  const params = new URLSearchParams();

  if (filters.search.trim()) params.set('search', filters.search.trim());
  if (filters.status) params.set('status', filters.status);
  if (filters.mailbox) params.set('mailbox', filters.mailbox);
  if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
  if (filters.dateTo) params.set('dateTo', filters.dateTo);
  if (page > 1) params.set('page', String(page));
  if (messageId) params.set('message', messageId);

  return params;
}

export function useVoicemailPageUrl() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const pageFromUrl = useMemo(
    () => parseVoicemailPage(searchParams.get('page')),
    [searchParams],
  );

  const filtersFromUrl = useMemo(
    () => parseVoicemailFiltersFromUrl(searchParams),
    [searchParams],
  );

  const messageFromUrl = useMemo(
    () => parseVoicemailMessageId(searchParams.get('message')),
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
    (filters: VoicemailListFilters, page: number) => {
      const messageId = searchParams.get('message');
      if (
        filtersEqual(parseVoicemailFiltersFromUrl(searchParams), filters)
        && parseVoicemailPage(searchParams.get('page')) === page
        && searchParams.get('message') === messageId
      ) {
        return;
      }
      writeUrl(buildVoicemailListSearchParams(filters, page, messageId));
    },
    [searchParams, writeUrl],
  );

  const setMessageInUrl = useCallback(
    (messageId: number | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (messageId) {
        params.set('message', String(messageId));
      } else {
        params.delete('message');
      }
      writeUrl(params);
    },
    [searchParams, writeUrl],
  );

  return {
    pageFromUrl,
    filtersFromUrl,
    messageFromUrl,
    setPageInUrl,
    setListUrl,
    setMessageInUrl,
  };
}
