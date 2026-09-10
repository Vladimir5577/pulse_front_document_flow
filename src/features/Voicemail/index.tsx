'use client';

import { Resizable } from '@heroui-pro/react/resizable';
import type { Key } from '@heroui/react';
import { useCallback, useEffect, useRef, useState } from 'react';

import '@/features/DocumentsFlow/documentsFlowResizable.css';
import {
  DOCUMENTS_FILTER_DEBOUNCE_MS,
  effectiveTextFilter,
  shouldApplyTextFilter,
} from '@/features/DocumentsFlow/documentsFlowFilters';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setSelectedVoicemail } from '@/redux/voicemail/voicemailSlice';
import { fetchVoicemailList } from '@/redux/voicemail/voicemailThunk';
import type { VoicemailRow } from '@/types/features/voicemail';

import {
  ALL_VOICEMAIL_MAILBOXES,
  ALL_VOICEMAIL_STATUSES,
} from './constants';
import { useVoicemailLayout } from './hooks/useVoicemailLayout';
import {
  EMPTY_VOICEMAIL_FILTERS,
  useVoicemailPageUrl,
  type VoicemailListFilters,
} from './hooks/useVoicemailPageUrl';
import {
  VOICEMAIL_DETAIL_MIN_SIZE,
  VOICEMAIL_DETAIL_PANEL_ID,
  VOICEMAIL_LIST_PANEL_ID,
  VOICEMAIL_RESIZABLE_AUTO_SAVE_ID,
} from './utils';
import { VoicemailDetailPanel } from './VoicemailDetailPanel';
import { VoicemailList } from './VoicemailList';

export default function Voicemail() {
  const dispatch = useAppDispatch();
  const { items, mailboxes, total, pages, loading, error, selected } = useAppSelector(
    (state) => state.voicemail,
  );

  const { detailDefaultSize, detailMaxSize, isLg, isReady, listDefaultSize } =
    useVoicemailLayout();
  const {
    pageFromUrl,
    filtersFromUrl,
    messageFromUrl,
    setPageInUrl,
    setListUrl,
    setMessageInUrl,
  } = useVoicemailPageUrl();

  const statusFilter = filtersFromUrl.status || ALL_VOICEMAIL_STATUSES;
  const mailboxFilter = filtersFromUrl.mailbox || ALL_VOICEMAIL_MAILBOXES;
  const { dateFrom, dateTo } = filtersFromUrl;
  const search = filtersFromUrl.search;

  const [searchDraft, setSearchDraft] = useState(search);

  const hasFilters =
    mailboxFilter !== ALL_VOICEMAIL_MAILBOXES ||
    Boolean(dateFrom) ||
    Boolean(dateTo) ||
    Boolean(search);
  const mailboxLabel =
    mailboxFilter === ALL_VOICEMAIL_MAILBOXES
      ? 'Все ящики'
      : (() => {
        const item = mailboxes.find((mailbox) => mailbox.mailbox === mailboxFilter);
        return item ? `${item.name} · ${item.mailbox}` : mailboxFilter;
      })();

  const applyFilters = useCallback(
    (patch: Partial<VoicemailListFilters>) => {
      setListUrl({ ...filtersFromUrl, ...patch }, 1);
    },
    [filtersFromUrl, setListUrl],
  );

  const setPageInUrlRef = useRef(setPageInUrl);
  useEffect(() => {
    setPageInUrlRef.current = setPageInUrl;
  });

  const loadList = useCallback(() => {
    return dispatch(
      fetchVoicemailList({
        page: pageFromUrl,
        filters: {
          status: filtersFromUrl.status || undefined,
          mailbox: filtersFromUrl.mailbox || undefined,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
        },
        search,
      }),
    ).then((result) => {
      if (
        result &&
        !result.appliedSearch &&
        pageFromUrl > 1 &&
        result.empty &&
        result.pages > 0 &&
        result.pages !== pageFromUrl
      ) {
        setPageInUrlRef.current(result.pages);
      }
    });
  }, [dateFrom, dateTo, dispatch, filtersFromUrl.mailbox, filtersFromUrl.status, pageFromUrl, search]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  useEffect(() => {
    setSearchDraft(search);
  }, [search]);

  useEffect(() => {
    if (!shouldApplyTextFilter(searchDraft)) return;
    const nextSearch = effectiveTextFilter(searchDraft);
    if (nextSearch === search) return;
    const timeoutId = window.setTimeout(() => {
      applyFilters({ search: nextSearch });
    }, DOCUMENTS_FILTER_DEBOUNCE_MS);
    return () => window.clearTimeout(timeoutId);
  }, [applyFilters, search, searchDraft]);

  useEffect(() => {
    dispatch(setSelectedVoicemail(messageFromUrl));
  }, [dispatch, messageFromUrl]);

  const resetFilters = useCallback(() => {
    setSearchDraft('');
    setListUrl(EMPTY_VOICEMAIL_FILTERS, 1);
  }, [setListUrl]);

  const handleStatusChange = useCallback(
    (key: Key) => {
      const next = String(key);
      applyFilters({ status: next === ALL_VOICEMAIL_STATUSES ? '' : next });
    },
    [applyFilters],
  );

  const handleSelect = useCallback(
    (row: VoicemailRow) => {
      dispatch(setSelectedVoicemail(row.id));
      setMessageInUrl(row.id);
    },
    [dispatch, setMessageInUrl],
  );

  const handleCloseDetail = useCallback(() => {
    setMessageInUrl(null);
  }, [setMessageInUrl]);

  if (!isReady) {
    return null;
  }

  const list = (
    <VoicemailList
      selectedId={selected?.id ?? null}
      mailboxes={mailboxes}
      mailboxFilter={mailboxFilter}
      mailboxLabel={mailboxLabel}
      dateFrom={dateFrom}
      dateTo={dateTo}
      searchDraft={searchDraft}
      statusFilter={statusFilter}
      rows={items}
      loading={loading}
      error={error}
      total={total}
      pages={pages}
      page={pageFromUrl}
      hasFilters={hasFilters}
      onSelect={handleSelect}
      onMailboxChange={(mailbox) => {
        applyFilters({ mailbox: mailbox === ALL_VOICEMAIL_MAILBOXES ? '' : mailbox });
      }}
      onDateFromChange={(value) => {
        applyFilters({ dateFrom: value });
      }}
      onDateToChange={(value) => {
        applyFilters({ dateTo: value });
      }}
      onSearchDraftChange={setSearchDraft}
      onStatusChange={handleStatusChange}
      onRefresh={() => void loadList()}
      onResetFilters={resetFilters}
      onPageChange={setPageInUrl}
    />
  );

  const detail = selected ? (
    <VoicemailDetailPanel
      key={selected.id}
      row={selected}
      onClose={handleCloseDetail}
    />
  ) : null;

  if (!isLg) {
    if (selected) {
      return (
        <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
          <div className="documents-flow-detail-panel app-scrollbar rounded-none flex min-h-0 flex-1 flex-col overflow-hidden">
            {detail}
          </div>
        </div>
      );
    }
    return list;
  }

  if (!selected) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
        {list}
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
      <Resizable
        autoSaveId={VOICEMAIL_RESIZABLE_AUTO_SAVE_ID}
        className="documents-flow-resizable h-full min-h-0"
        orientation="horizontal"
      >
        <Resizable.Panel
          id={VOICEMAIL_LIST_PANEL_ID}
          className="flex min-h-0 min-w-0 flex-col"
          defaultSize={listDefaultSize}
          minSize={100 - detailMaxSize}
        >
          {list}
        </Resizable.Panel>
        <Resizable.Handle
          aria-label="Изменить ширину панели обращения"
          type="line"
          withIndicator
        />
        <Resizable.Panel
          id={VOICEMAIL_DETAIL_PANEL_ID}
          className="documents-flow-detail-panel app-scrollbar rounded-none border-separator flex min-h-0 min-w-0 flex-col overflow-hidden border-l shadow-sm"
          defaultSize={detailDefaultSize}
          maxSize={detailMaxSize}
          minSize={VOICEMAIL_DETAIL_MIN_SIZE}
        >
          {detail}
        </Resizable.Panel>
      </Resizable>
    </div>
  );
}
