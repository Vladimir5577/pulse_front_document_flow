'use client';

import {
  ArrowRotateRight,
  ChevronRight,
  FileText,
  Funnel,
  FunnelXmark,
  Xmark,
} from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import {
  Avatar,
  Button,
  Chip,
  Disclosure,
  Input,
  Label,
  ListBox,
  Select,
  SearchField,
  Skeleton,
  Table,
  Tabs,
  TextField,
  Tooltip,
} from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { Pagination } from '@/components/Pagination';
import { formatDate, formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  citizenAppealFiltersChanged,
  citizenAppealFiltersReset,
} from '@/redux/citizenAppeals/citizenAppealsSlice';
import { fetchCitizenAppealList } from '@/redux/citizenAppeals/citizenAppealsThunk';
import type { CitizenAppealFilters } from '@/types/features/citizenAppeals';

import { CitizenAppealStatusChip } from './CitizenAppealStatusChip';
import {
  CITIZEN_APPEAL_CITY_CHOICES,
  CITIZEN_APPEAL_STATUS_CHOICES,
  CITIZEN_APPEAL_TYPE_CHOICES,
} from './constants';
import {
  getCitizenAppealCityLabel,
  getCitizenAppealInitials,
} from './utils';

const ALL_OPTION = { value: '', label: '— Все —' };
const ALL_STATUSES_TAB = 'all';

const EMPTY_FILTERS: CitizenAppealFilters = {
  search: '',
  status: '',
  city: '',
  appealType: '',
  dateFrom: '',
  dateTo: '',
};

const TABLE_COLUMNS = [
  { id: 'publicId', name: '№', className: 'w-[110px]' },
  { id: 'applicant', name: 'Заявитель', className: 'min-w-[220px]' },
  { id: 'appealType', name: 'Тип обращения', className: 'min-w-[180px]' },
  { id: 'city', name: 'Город', className: 'min-w-[130px]' },
  { id: 'status', name: 'Статус', className: 'min-w-[150px]' },
  { id: 'createdAt', name: 'Дата подачи', className: 'min-w-[170px]' },
  { id: 'actions', name: '', className: 'w-12' },
] as const;

function CitizenAppealListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-1 px-4 py-3" aria-hidden>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-4 py-2.5">
          <Skeleton className="h-4 w-16 rounded" />
          <div className="flex min-w-[220px] items-center gap-2.5">
            <Skeleton className="size-8 shrink-0 rounded-full" />
            <Skeleton className="h-4 w-40 rounded" />
          </div>
          <Skeleton className="h-4 w-36 rounded" />
          <Skeleton className="h-4 w-24 rounded" />
          <Skeleton className="h-6 w-28 rounded-full" />
          <Skeleton className="h-4 w-28 rounded" />
        </div>
      ))}
    </div>
  );
}

export default function CitizenAppeals() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { items, page, pageSize, total, filters, loading, error } = useAppSelector((state) => state.citizenAppeals);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canViewAppeals = userRoles.includes('ROLE_CITIZEN_APPEAL') || userRoles.includes('ROLE_ADMIN');

  const [draftFilters, setDraftFilters] = useState<CitizenAppealFilters>(filters);
  const advancedFiltersActive = Boolean(
    filters.city || filters.appealType || filters.dateFrom || filters.dateTo,
  );
  const [filtersExpanded, setFiltersExpanded] = useState(advancedFiltersActive);

  useEffect(() => {
    void dispatch(fetchCitizenAppealList());
  }, [dispatch]);

  useEffect(() => {
    setDraftFilters(filters);
  }, [filters]);

  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));

  const appliedAdvancedCount = useMemo(
    () =>
      [filters.city, filters.appealType, filters.dateFrom, filters.dateTo].filter(Boolean).length,
    [filters],
  );

  const hasAppliedFilters = useMemo(
    () => Object.values(filters).some((value) => value.trim() !== ''),
    [filters],
  );

  const applyFilters = useCallback(
    (nextFilters: CitizenAppealFilters) => {
      dispatch(citizenAppealFiltersChanged(nextFilters));
      void dispatch(fetchCitizenAppealList({ page: 1, filters: nextFilters }));
    },
    [dispatch],
  );

  const handlePageChange = useCallback(
    (nextPage: number) => {
      void dispatch(fetchCitizenAppealList({ page: nextPage }));
    },
    [dispatch],
  );

  const handleDraftFilterChange = useCallback((patch: Partial<CitizenAppealFilters>) => {
    setDraftFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleStatusTabChange = useCallback(
    (key: Key) => {
      const status = key === ALL_STATUSES_TAB ? '' : String(key);
      if (status === filters.status) {
        return;
      }
      applyFilters({ ...filters, status });
    },
    [applyFilters, filters],
  );

  const handleApplyFilters = useCallback(() => {
    applyFilters(draftFilters);
  }, [applyFilters, draftFilters]);

  const handleResetFilters = useCallback(() => {
    dispatch(citizenAppealFiltersReset());
    void dispatch(fetchCitizenAppealList({ page: 1, filters: EMPTY_FILTERS }));
  }, [dispatch]);

  const handleRefresh = useCallback(() => {
    void dispatch(fetchCitizenAppealList());
  }, [dispatch]);

  const handleRemoveFilter = useCallback(
    (patch: Partial<CitizenAppealFilters>) => {
      applyFilters({ ...filters, ...patch });
    },
    [applyFilters, filters],
  );

  const renderFilterSelect = (
    label: string,
    value: string,
    onChange: (nextValue: string) => void,
    choices: readonly { value: string; label: string }[],
  ) => (
    <Select
      className="w-full"
      value={value || null}
      onChange={(nextValue: Key | null) => onChange(nextValue ? String(nextValue) : '')}
      aria-label={label}
    >
      <Label>{label}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          <ListBox.Item id={ALL_OPTION.value} textValue={ALL_OPTION.label}>
            {ALL_OPTION.label}
            <ListBox.ItemIndicator />
          </ListBox.Item>
          {choices.map((choice) => (
            <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
              {choice.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );

  const activeFilterChips = useMemo(() => {
    const chips: { id: string; label: string; patch: Partial<CitizenAppealFilters> }[] = [];

    if (filters.search.trim()) {
      chips.push({
        id: 'search',
        label: `Поиск: ${filters.search.trim()}`,
        patch: { search: '' },
      });
    }
    if (filters.city) {
      chips.push({
        id: 'city',
        label: `Город: ${getCitizenAppealCityLabel(filters.city)}`,
        patch: { city: '' },
      });
    }
    if (filters.appealType) {
      const typeLabel =
        CITIZEN_APPEAL_TYPE_CHOICES.find((choice) => choice.value === filters.appealType)?.label ??
        filters.appealType;
      chips.push({
        id: 'appealType',
        label: `Тип: ${typeLabel}`,
        patch: { appealType: '' },
      });
    }
    if (filters.dateFrom || filters.dateTo) {
      chips.push({
        id: 'period',
        label: `Период: ${formatDate(filters.dateFrom)} — ${formatDate(filters.dateTo)}`,
        patch: { dateFrom: '', dateTo: '' },
      });
    }

    return chips;
  }, [filters]);

  const tableContent = useMemo(() => {
    if (loading && items.length === 0) {
      return <CitizenAppealListSkeleton />;
    }

    if (!loading && items.length === 0) {
      if (hasAppliedFilters) {
        return (
          <EmptyState>
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                <FunnelXmark className="size-6" />
              </EmptyState.Media>
              <EmptyState.Title>Ничего не найдено</EmptyState.Title>
              <EmptyState.Description>
                По текущим фильтрам обращения отсутствуют. Попробуйте изменить условия поиска.
              </EmptyState.Description>
            </EmptyState.Header>
            <EmptyState.Content>
              <Button variant="secondary" size="sm" onPress={handleResetFilters}>
                Сбросить фильтры
              </Button>
            </EmptyState.Content>
          </EmptyState>
        );
      }

      return (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <FileText className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>Обращений пока нет</EmptyState.Title>
            <EmptyState.Description>
              Новые обращения граждан появятся здесь автоматически после подачи.
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <Table variant="primary">
        <Table.ScrollContainer>
          <Table.Content aria-label="Список обращений граждан" className="min-w-[1000px]">
            <Table.Header columns={[...TABLE_COLUMNS]}>
              {(column) => (
                <Table.Column
                  id={column.id}
                  className={column.className}
                  isRowHeader={column.id === 'publicId'}
                >
                  {column.name}
                </Table.Column>
              )}
            </Table.Header>
            <Table.Body>
              {items.map((item, index) => (
                <Table.Row
                  key={item.id}
                  id={String(item.id)}
                  className={
                    index === items.length - 1
                      ? 'cursor-pointer [&_td]:border-b-0'
                      : 'cursor-pointer'
                  }
                  onAction={() => router.push(`/citizen-appeals/${item.id}`)}
                >
                  <Table.Cell>
                    <span className="text-muted font-mono text-xs">{item.publicId}</span>
                  </Table.Cell>
                  <Table.Cell>
                    <div className="flex items-center gap-2.5">
                      <Avatar size="sm">
                        <Avatar.Fallback>{getCitizenAppealInitials(item.fio)}</Avatar.Fallback>
                      </Avatar>
                      <span className="font-medium">{item.fio}</span>
                    </div>
                  </Table.Cell>
                  <Table.Cell className="text-sm">{item.appealTypeLabel}</Table.Cell>
                  <Table.Cell className="text-muted text-sm">
                    {getCitizenAppealCityLabel(item.city)}
                  </Table.Cell>
                  <Table.Cell>
                    <CitizenAppealStatusChip status={item.status} statusLabel={item.statusLabel} />
                  </Table.Cell>
                  <Table.Cell className="text-muted text-xs">
                    {formatDateTimeHumanized(item.createdAt)}
                  </Table.Cell>
                  <Table.Cell>
                    <ChevronRight className="text-muted size-4" />
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Content>
        </Table.ScrollContainer>
      </Table>
    );
  }, [items, loading, hasAppliedFilters, handleResetFilters, router]);

  if (!canViewAppeals) {
    return (
      <div className="p-4 text-sm text-danger">
        Недостаточно прав для просмотра обращений граждан.
      </div>
    );
  }

  return (
    <div className="p-2 md:p-6">
      <Widget className="w-full">
        <Widget.Header className="flex h-auto flex-col gap-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex shrink-0 items-baseline gap-3">
            <Widget.Title>Обращения граждан</Widget.Title>
            <Widget.Description>Всего: {total}</Widget.Description>
          </div>

          <div className="flex w-full items-center gap-2 sm:w-auto sm:justify-end">
            <SearchField
              className="w-full sm:min-w-[280px] sm:max-w-sm"
              value={draftFilters.search}
              onChange={(value) => handleDraftFilterChange({ search: value })}
              onSubmit={() => applyFilters({ ...draftFilters })}
              onClear={() => applyFilters({ ...draftFilters, search: '' })}
              aria-label="Поиск по обращениям"
            >
              <Label className="sr-only">Поиск</Label>
              <SearchField.Group>
                <SearchField.SearchIcon />
                <SearchField.Input placeholder="ФИО, адрес или текст" />
                <SearchField.ClearButton />
              </SearchField.Group>
            </SearchField>

            <Tooltip delay={300}>
              <Button
                isIconOnly
                variant="tertiary"
                aria-label="Обновить список"
                isPending={loading}
                onPress={handleRefresh}
              >
                <ArrowRotateRight className="size-4.5" />
              </Button>
              <Tooltip.Content>
                <p>Обновить список</p>
              </Tooltip.Content>
            </Tooltip>
          </div>
        </Widget.Header>

        <Widget.Content className="space-y-4">
          <div className="space-y-3">
            <Tabs
              selectedKey={filters.status || ALL_STATUSES_TAB}
              onSelectionChange={handleStatusTabChange}
              className="w-full"
            >
              <Tabs.ListContainer>
                <Tabs.List aria-label="Фильтр по статусу обращения">
                  <Tabs.Tab id={ALL_STATUSES_TAB}>
                    Все
                    <Tabs.Indicator />
                  </Tabs.Tab>
                  {CITIZEN_APPEAL_STATUS_CHOICES.map((choice) => (
                    <Tabs.Tab key={choice.value} id={choice.value}>
                      {choice.label}
                      <Tabs.Indicator />
                    </Tabs.Tab>
                  ))}
                </Tabs.List>
              </Tabs.ListContainer>
            </Tabs>

            <Disclosure isExpanded={filtersExpanded} onExpandedChange={setFiltersExpanded}>
              <div className="flex flex-wrap items-center gap-2">
                <Disclosure.Heading>
                  <Button slot="trigger" variant="secondary" size="sm">
                    <Funnel className="size-4" />
                    Фильтры
                    {appliedAdvancedCount > 0 ? (
                      <Chip size="sm" color="accent" variant="primary">
                        {appliedAdvancedCount}
                      </Chip>
                    ) : null}
                    <Disclosure.Indicator />
                  </Button>
                </Disclosure.Heading>

                {activeFilterChips.map((chip) => (
                  <Button
                    key={chip.id}
                    size="sm"
                    variant="secondary"
                    onPress={() => handleRemoveFilter(chip.patch)}
                  >
                    {chip.label}
                    <Xmark className="size-3.5" />
                  </Button>
                ))}

                {hasAppliedFilters ? (
                  <Button size="sm" variant="tertiary" onPress={handleResetFilters}>
                    Сбросить всё
                  </Button>
                ) : null}
              </div>

              <Disclosure.Content>
                <Disclosure.Body className="rounded-xl border border-border bg-default-50 p-4 dark:bg-default-100/40">
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    {renderFilterSelect(
                      'Тип обращения',
                      draftFilters.appealType,
                      (value) => handleDraftFilterChange({ appealType: value }),
                      CITIZEN_APPEAL_TYPE_CHOICES,
                    )}
                    {renderFilterSelect(
                      'Город',
                      draftFilters.city,
                      (value) => handleDraftFilterChange({ city: value }),
                      CITIZEN_APPEAL_CITY_CHOICES,
                    )}
                    <TextField>
                      <Label>Дата от</Label>
                      <Input
                        type="date"
                        value={draftFilters.dateFrom}
                        onChange={(event) => handleDraftFilterChange({ dateFrom: event.target.value })}
                      />
                    </TextField>
                    <TextField>
                      <Label>Дата до</Label>
                      <Input
                        type="date"
                        value={draftFilters.dateTo}
                        onChange={(event) => handleDraftFilterChange({ dateTo: event.target.value })}
                      />
                    </TextField>
                  </div>

                  <div className="mt-4 flex flex-wrap justify-end gap-2">
                    <Button variant="secondary" size="sm" onPress={handleResetFilters}>
                      Сбросить
                    </Button>
                    <Button variant="primary" size="sm" onPress={handleApplyFilters}>
                      Применить
                    </Button>
                  </div>
                </Disclosure.Body>
              </Disclosure.Content>
            </Disclosure>
          </div>

          {error ? (
            <div className="text-danger text-sm" role="alert">
              {error}
            </div>
          ) : null}

          {tableContent}
        </Widget.Content>

        {totalPages > 1 ? (
          <Widget.Footer>
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              totalItems={total}
              itemsPerPage={pageSize}
              isLoading={loading}
              onPageChange={handlePageChange}
            />
          </Widget.Footer>
        ) : null}
      </Widget>
    </div>
  );
}
