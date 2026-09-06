'use client';

import { Resizable } from '@heroui-pro/react/resizable';
import type { Key } from '@heroui/react';
import { useCallback, useEffect, useRef, useState } from 'react';

import '@/features/DocumentsFlow/documentsFlowResizable.css';
import { toast } from '@/components/Toast';
import {
  DOCUMENTS_FILTER_DEBOUNCE_MS,
  effectiveTextFilter,
  shouldApplyTextFilter,
} from '@/features/DocumentsFlow/documentsFlowFilters';
import { useAppSelector } from '@/redux/hooks';
import type {
  VoicemailMailbox,
  VoicemailPatchPayload,
  VoicemailRow,
} from '@/types/features/voicemail';

import { fetchVoicemailMailboxes, fetchVoicemailMessages, patchVoicemailMessage } from './api';
import {
  ALL_VOICEMAIL_MAILBOXES,
  ALL_VOICEMAIL_STATUSES,
  DEFAULT_VOICEMAIL_PAGE_SIZE,
  VOICEMAIL_SEARCH_SCAN_LIMIT,
} from './constants';
import { useVoicemailLayout } from './hooks/useVoicemailLayout';
import {
  EMPTY_VOICEMAIL_FILTERS,
  useVoicemailPageUrl,
  type VoicemailListFilters,
} from './hooks/useVoicemailPageUrl';
import {
  formatVoicemailUserName,
  matchesVoicemailSearch,
  toVoicemailRow,
  VOICEMAIL_DETAIL_MIN_SIZE,
  VOICEMAIL_DETAIL_PANEL_ID,
  VOICEMAIL_LIST_PANEL_ID,
  VOICEMAIL_RESIZABLE_AUTO_SAVE_ID,
} from './utils';
import { VoicemailDetailPanel } from './VoicemailDetailPanel';
import { VoicemailList } from './VoicemailList';

export default function Voicemail() {
  const user = useAppSelector((state) => state.auth.user);
  const userRoles = user?.roles ?? [];
  const canView =
    userRoles.includes('ROLE_CITIZEN_APPEAL') ||
    userRoles.includes('ROLE_ANALYTIC') ||
    userRoles.includes('ROLE_ADMIN');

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

  const [mailboxes, setMailboxes] = useState<VoicemailMailbox[]>([]);
  const [rows, setRows] = useState<VoicemailRow[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [searchDraft, setSearchDraft] = useState(search);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedRow, setSelectedRow] = useState<VoicemailRow | null>(null);
  /** Поиск по номеру смотрит только последние VOICEMAIL_SEARCH_SCAN_LIMIT записей, а их больше (FE-23). */
  const [scanTruncated, setScanTruncated] = useState(false);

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

  // setPageInUrl closes over searchParams — keep it out of loadList or a row click refetches the list.
  const setPageInUrlRef = useRef(setPageInUrl);
  useEffect(() => {
    setPageInUrlRef.current = setPageInUrl;
  });

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const appliedSearch = effectiveTextFilter(search);
      const [summary, pack] = await Promise.all([
        fetchVoicemailMailboxes(),
        fetchVoicemailMessages(
          appliedSearch ? 1 : pageFromUrl,
          {
            status: filtersFromUrl.status || undefined,
            mailbox: filtersFromUrl.mailbox || undefined,
            dateFrom: dateFrom || undefined,
            dateTo: dateTo || undefined,
          },
          appliedSearch ? VOICEMAIL_SEARCH_SCAN_LIMIT : DEFAULT_VOICEMAIL_PAGE_SIZE,
        ),
      ]);
      let nextRows = pack.items.map(toVoicemailRow);
      const nextTotal = pack.pagination.total;
      let nextPages = pack.pagination.pages;
      if (appliedSearch) {
        nextRows = nextRows.filter((row) =>
          matchesVoicemailSearch(row.callerNumber, row.callerName, appliedSearch),
        );
        // Общий счётчик не подменяем числом найденного: интерфейс покажет
        // «найдено X среди просмотренных Y» и предупредит, что просмотрено не всё.
        nextPages = 1;
      }
      setScanTruncated(Boolean(appliedSearch) && pack.pagination.total > VOICEMAIL_SEARCH_SCAN_LIMIT);
      setMailboxes(summary.items);
      setRows(nextRows);
      setTotal(nextTotal);
      setPages(nextPages);
      if (
        !appliedSearch &&
        pageFromUrl > 1 &&
        pack.items.length === 0 &&
        pack.pagination.pages > 0 &&
        pack.pagination.pages !== pageFromUrl
      ) {
        setPageInUrlRef.current(pack.pagination.pages);
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Не удалось загрузить голосовую почту');
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo, filtersFromUrl.mailbox, filtersFromUrl.status, pageFromUrl, search]);

  useEffect(() => {
    if (!canView) return;
    void loadList();
  }, [canView, loadList]);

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
    if (messageFromUrl == null) {
      setSelectedRow(null);
      return;
    }
    setSelectedRow((current) => {
      const fromList = rows.find((row) => row.id === messageFromUrl);
      if (fromList) return fromList;
      return current?.id === messageFromUrl ? current : null;
    });
  }, [messageFromUrl, rows]);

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
      setSelectedRow(row);
      setMessageInUrl(row.id);
    },
    [setMessageInUrl],
  );

  const handleCloseDetail = useCallback(() => {
    setMessageInUrl(null);
  }, [setMessageInUrl]);

  const handlePatch = useCallback(
    async (payload: VoicemailPatchPayload) => {
      if (!selectedRow) return;
      const updatedByName = formatVoicemailUserName(user);
      setSaving(true);
      try {
        const updated = await patchVoicemailMessage(selectedRow.id, {
          ...payload,
          ...(updatedByName ? { updatedByName } : {}),
        });
        const nextRow = toVoicemailRow(updated);
        setRows((current) =>
          current.map((row) => (row.id === nextRow.id ? nextRow : row)),
        );
        setSelectedRow(nextRow);
        toast.success(payload.status ? 'Статус обновлён' : 'Комментарий сохранён');
      } catch {
        // apiFetch toast
      } finally {
        setSaving(false);
      }
    },
    [selectedRow, user],
  );

  if (!canView) {
    return (
      <div className="p-4 text-sm text-danger">
        Недостаточно прав для просмотра голосовой почты.
      </div>
    );
  }

  if (!isReady) {
    return null;
  }

  const list = (
    <VoicemailList
      selectedId={selectedRow?.id ?? null}
      searchApplied={Boolean(effectiveTextFilter(search))}
      scanTruncated={scanTruncated}
      mailboxes={mailboxes}
      mailboxFilter={mailboxFilter}
      mailboxLabel={mailboxLabel}
      dateFrom={dateFrom}
      dateTo={dateTo}
      searchDraft={searchDraft}
      statusFilter={statusFilter}
      rows={rows}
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

  const detail = selectedRow ? (
    <VoicemailDetailPanel
      key={selectedRow.id}
      row={selectedRow}
      saving={saving}
      onClose={handleCloseDetail}
      onPatch={handlePatch}
    />
  ) : null;

  if (!isLg) {
    if (selectedRow) {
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

  if (!selectedRow) {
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
