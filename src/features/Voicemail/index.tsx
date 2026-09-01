'use client';

import { Resizable } from '@heroui-pro/react/resizable';
import type { Key } from '@heroui/react';
import { useCallback, useEffect, useState } from 'react';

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

  const [mailboxes, setMailboxes] = useState<VoicemailMailbox[]>([]);
  const [rows, setRows] = useState<VoicemailRow[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>('new');
  const [mailboxFilter, setMailboxFilter] = useState(ALL_VOICEMAIL_MAILBOXES);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedRow, setSelectedRow] = useState<VoicemailRow | null>(null);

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

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const appliedSearch = effectiveTextFilter(search);
      const [summary, pack] = await Promise.all([
        fetchVoicemailMailboxes(),
        fetchVoicemailMessages(
          appliedSearch ? 1 : page,
          {
            status: statusFilter === ALL_VOICEMAIL_STATUSES ? undefined : statusFilter,
            mailbox: mailboxFilter === ALL_VOICEMAIL_MAILBOXES ? undefined : mailboxFilter,
            dateFrom: dateFrom || undefined,
            dateTo: dateTo || undefined,
          },
          appliedSearch ? VOICEMAIL_SEARCH_SCAN_LIMIT : DEFAULT_VOICEMAIL_PAGE_SIZE,
        ),
      ]);
      let nextRows = pack.items.map(toVoicemailRow);
      let nextTotal = pack.pagination.total;
      let nextPages = pack.pagination.pages;
      if (appliedSearch) {
        nextRows = nextRows.filter((row) =>
          matchesVoicemailSearch(row.callerNumber, row.callerName, appliedSearch),
        );
        nextTotal = nextRows.length;
        nextPages = 1;
      }
      setMailboxes(summary.items);
      setRows(nextRows);
      setTotal(nextTotal);
      setPages(nextPages);
      setSelectedRow((current) => {
        if (!current) return current;
        return nextRows.find((row) => row.id === current.id) ?? current;
      });
      if (
        !appliedSearch &&
        page > 1 &&
        pack.items.length === 0 &&
        pack.pagination.pages > 0 &&
        pack.pagination.pages !== page
      ) {
        setPage(pack.pagination.pages);
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Не удалось загрузить голосовую почту');
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo, mailboxFilter, page, search, statusFilter]);

  useEffect(() => {
    if (!canView) return;
    void loadList();
  }, [canView, loadList]);

  useEffect(() => {
    if (!shouldApplyTextFilter(searchDraft)) return;
    const nextSearch = effectiveTextFilter(searchDraft);
    if (nextSearch === search) return;
    const timeoutId = window.setTimeout(() => {
      setSearch(nextSearch);
      setPage(1);
    }, DOCUMENTS_FILTER_DEBOUNCE_MS);
    return () => window.clearTimeout(timeoutId);
  }, [search, searchDraft]);

  const resetFilters = useCallback(() => {
    setStatusFilter('new');
    setMailboxFilter(ALL_VOICEMAIL_MAILBOXES);
    setDateFrom('');
    setDateTo('');
    setSearchDraft('');
    setSearch('');
    setPage(1);
  }, []);

  const handleStatusChange = useCallback((key: Key) => {
    setStatusFilter(String(key));
    setPage(1);
  }, []);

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
      page={page}
      hasFilters={hasFilters}
      onSelect={setSelectedRow}
      onMailboxChange={(mailbox) => {
        setMailboxFilter(mailbox);
        setPage(1);
      }}
      onDateFromChange={(value) => {
        setDateFrom(value);
        setPage(1);
      }}
      onDateToChange={(value) => {
        setDateTo(value);
        setPage(1);
      }}
      onSearchDraftChange={setSearchDraft}
      onStatusChange={handleStatusChange}
      onRefresh={() => void loadList()}
      onResetFilters={resetFilters}
      onPageChange={setPage}
    />
  );

  const detail = selectedRow ? (
    <VoicemailDetailPanel
      row={selectedRow}
      saving={saving}
      onClose={() => setSelectedRow(null)}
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
