'use client';

import { ArrowRotateRight, Funnel, FunnelXmark, Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Chip, Label, ListBox, SearchField, Select } from '@heroui/react';
import { Segment, Widget } from '@heroui-pro/react';
import { useCallback, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { Pagination } from '@/components/Pagination';
import { DocumentsFlowDateFilter } from '@/features/DocumentsFlow/DocumentsFlowDateFilter';
import { cn, formatDate } from '@/lib/utils';
import type { VoicemailMailbox, VoicemailRow } from '@/types/features/voicemail';

import {
  ALL_VOICEMAIL_MAILBOXES,
  ALL_VOICEMAIL_STATUSES,
  DEFAULT_VOICEMAIL_PAGE_SIZE,
  VOICEMAIL_SEARCH_SCAN_LIMIT,
  VOICEMAIL_STATUS_CHOICES,
} from './constants';
import { VoicemailTable } from './VoicemailTable';

const STATUS_TABS = [
  { value: ALL_VOICEMAIL_STATUSES, label: 'Все' },
  ...VOICEMAIL_STATUS_CHOICES.map((choice) => ({
    value: choice.value,
    label: choice.label,
  })),
] as const;

type VoicemailListProps = {
  selectedId: number | null;
  /** Применён поиск по номеру: показываем «найдено из просмотренных», а не «Всего». */
  searchApplied: boolean;
  /** Записей больше, чем просматривает поиск (FE-23). */
  scanTruncated: boolean;
  mailboxes: VoicemailMailbox[];
  mailboxFilter: string;
  mailboxLabel: string;
  dateFrom: string;
  dateTo: string;
  searchDraft: string;
  statusFilter: string;
  rows: VoicemailRow[];
  loading: boolean;
  error: string | null;
  total: number;
  pages: number;
  page: number;
  hasFilters: boolean;
  onSelect: (row: VoicemailRow) => void;
  onMailboxChange: (mailbox: string) => void;
  onDateFromChange: (value: string) => void;
  onDateToChange: (value: string) => void;
  onSearchDraftChange: (value: string) => void;
  onStatusChange: (key: Key) => void;
  onRefresh: () => void;
  onResetFilters: () => void;
  onPageChange: (page: number) => void;
};

export function VoicemailList({
  selectedId,
  searchApplied,
  scanTruncated,
  mailboxes,
  mailboxFilter,
  mailboxLabel,
  dateFrom,
  dateTo,
  searchDraft,
  statusFilter,
  rows,
  loading,
  error,
  total,
  pages,
  page,
  hasFilters,
  onSelect,
  onMailboxChange,
  onDateFromChange,
  onDateToChange,
  onSearchDraftChange,
  onStatusChange,
  onRefresh,
  onResetFilters,
  onPageChange,
}: VoicemailListProps) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filterChips = useMemo(() => {
    const chips: Array<{ key: 'search' | 'dateFrom' | 'dateTo'; label: string }> = [];
    if (searchDraft) chips.push({ key: 'search', label: `Номер: ${searchDraft}` });
    if (dateFrom) chips.push({ key: 'dateFrom', label: `Дата от: ${formatDate(dateFrom)}` });
    if (dateTo) chips.push({ key: 'dateTo', label: `Дата до: ${formatDate(dateTo)}` });
    return chips;
  }, [dateFrom, dateTo, searchDraft]);
  const advancedCount = filterChips.length;
  const panelOpen = filtersOpen || advancedCount > 0;

  const handleToggleFilters = useCallback(() => {
    if (!panelOpen) {
      setFiltersOpen(true);
      return;
    }
    setFiltersOpen(false);
    if (searchDraft) onSearchDraftChange('');
    if (dateFrom) onDateFromChange('');
    if (dateTo) onDateToChange('');
  }, [
    dateFrom,
    dateTo,
    onDateFromChange,
    onDateToChange,
    onSearchDraftChange,
    panelOpen,
    searchDraft,
  ]);

  const clearChip = useCallback(
    (key: 'search' | 'dateFrom' | 'dateTo') => {
      if (key === 'search') onSearchDraftChange('');
      else if (key === 'dateFrom') onDateFromChange('');
      else onDateToChange('');
    },
    [onDateFromChange, onDateToChange, onSearchDraftChange],
  );

  return (
    <div
      className={cn(
        'flex w-full min-w-0 flex-col px-2 pt-3 pb-0 md:pl-6 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden',
        selectedId != null ? 'pr-0' : 'md:pr-6',
      )}
    >
      <Widget
        className={cn(
          'flex w-full min-w-0 flex-col gap-4 p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden',
          selectedId != null && 'rounded-e-none',
        )}
      >
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <div className="w-full min-w-0 sm:w-64">
            <Select
              className="w-full"
              placeholder="Ящик"
              value={mailboxFilter === ALL_VOICEMAIL_MAILBOXES ? null : mailboxFilter}
              onChange={(value: Key | null) => {
                onMailboxChange(value ? String(value) : ALL_VOICEMAIL_MAILBOXES);
              }}
              aria-label="Ящик"
            >
              <Select.Trigger>
                <Select.Value>
                  {mailboxFilter === ALL_VOICEMAIL_MAILBOXES ? undefined : mailboxLabel}
                </Select.Value>
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover className="rounded-xl">
                <ListBox>
                  <ListBox.Item id={ALL_VOICEMAIL_MAILBOXES} textValue="Все ящики">
                    — Все —
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                  {mailboxes.map((item) => (
                    <ListBox.Item
                      key={item.mailbox}
                      id={item.mailbox}
                      textValue={`${item.name} ${item.mailbox}`}
                    >
                      {item.name}
                      <span className="text-muted ms-1 font-mono text-xs">{item.mailbox}</span>
                      {item.total > 0 ? ` · ${item.total}` : ''}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
          </div>
          <div className="relative shrink-0">
            <ButtonIcon
              label={panelOpen ? 'Сбросить фильтры' : 'Фильтры'}
              size="md"
              variant="secondary"
              onPress={handleToggleFilters}
            >
              {panelOpen ? (
                <FunnelXmark className="size-4" />
              ) : (
                <Funnel className="size-4" />
              )}
            </ButtonIcon>
            {advancedCount > 0 ? (
              <span className="bg-accent text-accent-foreground pointer-events-none absolute -top-0.5 -end-0.5 flex size-4 items-center justify-center rounded-full text-[10px] font-semibold">
                {advancedCount}
              </span>
            ) : null}
          </div>
          <ButtonIcon
            label="Обновить список"
            size="md"
            variant="secondary"
            isPending={loading}
            onPress={onRefresh}
          >
            <ArrowRotateRight className="size-4" />
          </ButtonIcon>
          <p className="text-muted hidden min-w-0 text-sm lg:ms-auto lg:block">
            {searchApplied
              ? `Найдено: ${rows.length} из просмотренных ${Math.min(total, VOICEMAIL_SEARCH_SCAN_LIMIT)}`
              : `Всего: ${total}`}
          </p>
        </div>

        {panelOpen ? (
          <div className="flex shrink-0 flex-col gap-3">
            <div className="border-border bg-default/30 grid grid-cols-1 gap-3 rounded-xl border p-3 sm:grid-cols-2 xl:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label>Номер телефона</Label>
                <SearchField
                  aria-label="Номер телефона"
                  variant="primary"
                  className="w-full"
                  value={searchDraft}
                  onChange={onSearchDraftChange}
                >
                  <SearchField.Group className="w-full">
                    <SearchField.SearchIcon />
                    <SearchField.Input className="w-full" placeholder="Номер телефона" />
                    <SearchField.ClearButton />
                  </SearchField.Group>
                </SearchField>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Дата от</Label>
                <DocumentsFlowDateFilter
                  aria-label="Дата от"
                  value={dateFrom}
                  onChange={onDateFromChange}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Дата до</Label>
                <DocumentsFlowDateFilter
                  aria-label="Дата до"
                  value={dateTo}
                  onChange={onDateToChange}
                />
              </div>
            </div>
            {advancedCount > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                {filterChips.map((chip) => (
                  <Chip
                    key={chip.key}
                    color="accent"
                    size="sm"
                    variant="soft"
                    className="max-w-full pe-1"
                  >
                    <Chip.Label className="truncate">{chip.label}</Chip.Label>
                    <ButtonIcon
                      label={`Убрать фильтр: ${chip.label}`}
                      className="text-inherit max-h-4 max-w-4 min-h-4 min-w-4 shrink-0 hover:bg-transparent"
                      size="sm"
                      variant="ghost"
                      onPress={() => clearChip(chip.key)}
                    >
                      <Xmark className="size-3" />
                    </ButtonIcon>
                  </Chip>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        <Segment
          aria-label="Фильтр по статусу"
          className="w-full"
          selectedKey={statusFilter}
          size="sm"
          onSelectionChange={onStatusChange}
        >
          {STATUS_TABS.map((tab) => (
            <Segment.Item key={tab.value} className="min-w-fit flex-1" id={tab.value}>
              {tab.label}
            </Segment.Item>
          ))}
        </Segment>

        {error ? (
          <p className="text-danger shrink-0 text-sm" role="alert">
            {error}
          </p>
        ) : null}
        {scanTruncated ? (
          <p className="text-warning shrink-0 text-xs" role="status">
            Поиск по номеру идёт только по последним {VOICEMAIL_SEARCH_SCAN_LIMIT} записям под
            текущими фильтрами — сузьте период фильтрами «Дата от/до».
          </p>
        ) : null}

        <div className="w-full min-w-0 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          <VoicemailTable
            rows={rows}
            loading={loading}
            hasFilters={hasFilters}
            scanTruncated={scanTruncated}
            statusFilter={statusFilter}
            selectedId={selectedId}
            onSelect={onSelect}
            onResetFilters={onResetFilters}
          />
        </div>

        {pages > 1 ? (
          <Pagination
            currentPage={page}
            totalPages={pages}
            totalItems={total}
            itemsPerPage={DEFAULT_VOICEMAIL_PAGE_SIZE}
            isLoading={loading}
            onPageChange={onPageChange}
          />
        ) : null}
      </Widget>
    </div>
  );
}
