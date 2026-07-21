'use client';

import { FileText } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, Input, Label, ListBox, Select, Spinner, Table, TextField } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { Pagination } from '@/components/Pagination';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  citizenAppealFiltersChanged,
  citizenAppealFiltersReset,
} from '@/redux/citizenAppeals/citizenAppealsSlice';
import { fetchCitizenAppealList } from '@/redux/citizenAppeals/citizenAppealsThunk';
import type { CitizenAppealFilters } from '@/types/features/citizenAppeals';

import {
  CITIZEN_APPEAL_CITY_CHOICES,
  CITIZEN_APPEAL_STATUS_CHOICES,
  CITIZEN_APPEAL_TYPE_CHOICES,
} from './constants';
import { getCitizenAppealCityLabel, getCitizenAppealStatusColor } from './utils';

const ALL_OPTION = { value: '', label: '— Все —' };

const TABLE_COLUMNS = [
  { id: 'publicId', name: '№' },
  { id: 'fio', name: 'ФИО' },
  { id: 'appealType', name: 'Тип' },
  { id: 'city', name: 'Город' },
  { id: 'status', name: 'Статус' },
  { id: 'createdAt', name: 'Дата подачи' },
] as const;

export default function CitizenAppeals() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { items, page, pageSize, total, filters, loading, error } = useAppSelector((state) => state.citizenAppeals);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canViewAppeals = userRoles.includes('ROLE_CITIZEN_APPEAL') || userRoles.includes('ROLE_ADMIN');

  const [draftFilters, setDraftFilters] = useState<CitizenAppealFilters>(filters);

  useEffect(() => {
    void dispatch(fetchCitizenAppealList());
  }, [dispatch]);

  useEffect(() => {
    setDraftFilters(filters);
  }, [filters]);

  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));

  const handlePageChange = useCallback(
    (nextPage: number) => {
      void dispatch(fetchCitizenAppealList({ page: nextPage }));
    },
    [dispatch],
  );

  const handleDraftFilterChange = useCallback((patch: Partial<CitizenAppealFilters>) => {
    setDraftFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleApplyFilters = useCallback(() => {
    dispatch(citizenAppealFiltersChanged(draftFilters));
    void dispatch(fetchCitizenAppealList({ page: 1, filters: draftFilters }));
  }, [dispatch, draftFilters]);

  const handleResetFilters = useCallback(() => {
    dispatch(citizenAppealFiltersReset());
    void dispatch(fetchCitizenAppealList({
      page: 1,
      filters: {
        search: '',
        status: '',
        city: '',
        appealType: '',
        dateFrom: '',
        dateTo: '',
      },
    }));
  }, [dispatch]);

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

  const tableContent = useMemo(() => {
    if (loading && items.length === 0) {
      return (
        <div className="flex justify-center py-16">
          <Spinner size="lg" color="accent" />
        </div>
      );
    }

    if (!loading && items.length === 0) {
      return (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <FileText className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>Обращений не найдено</EmptyState.Title>
            <EmptyState.Description>
              По текущим фильтрам обращения отсутствуют.
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <Table variant="primary">
        <Table.ScrollContainer>
          <Table.Content aria-label="Список обращений граждан">
            <Table.Header columns={[...TABLE_COLUMNS]}>
              {(column) => (
                <Table.Column id={column.id} isRowHeader={column.id === 'publicId'}>
                  {column.name}
                </Table.Column>
              )}
            </Table.Header>
            <Table.Body>
              {items.map((item) => (
                <Table.Row
                  key={item.id}
                  id={String(item.id)}
                  className="cursor-pointer"
                  onAction={() => router.push(`/citizen-appeals/${item.id}`)}
                >
                  <Table.Cell className="text-muted text-xs">{item.publicId}</Table.Cell>
                  <Table.Cell className="font-medium">{item.fio}</Table.Cell>
                  <Table.Cell className="text-muted text-sm">{item.appealTypeLabel}</Table.Cell>
                  <Table.Cell>{getCitizenAppealCityLabel(item.city)}</Table.Cell>
                  <Table.Cell>
                    <Chip size="sm" color={getCitizenAppealStatusColor(item.status)} variant="soft">
                      {item.statusLabel}
                    </Chip>
                  </Table.Cell>
                  <Table.Cell className="text-muted text-xs">
                    {formatDateTimeHumanized(item.createdAt)}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Content>
        </Table.ScrollContainer>
      </Table>
    );
  }, [items, loading, router]);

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
        <Widget.Header className="flex h-auto flex-col gap-4 py-3 sm:flex-row sm:items-end sm:justify-between">
          <Widget.Title>Обращения граждан</Widget.Title>
        </Widget.Header>

        <Widget.Content className="space-y-4">
          <Widget className="w-full">
            <Widget.Header>
              <Widget.Title>Фильтры</Widget.Title>
            </Widget.Header>
            <Widget.Content className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                <TextField>
                  <Label>Поиск</Label>
                  <Input
                    value={draftFilters.search}
                    onChange={(event) => handleDraftFilterChange({ search: event.target.value })}
                    placeholder="ФИО или адрес"
                  />
                </TextField>

                {renderFilterSelect(
                  'Статус',
                  draftFilters.status,
                  (value) => handleDraftFilterChange({ status: value }),
                  CITIZEN_APPEAL_STATUS_CHOICES,
                )}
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

              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="secondary" size="sm" onPress={handleResetFilters}>
                  Сбросить
                </Button>
                <Button variant="primary" size="sm" onPress={handleApplyFilters}>
                  Применить
                </Button>
              </div>
            </Widget.Content>
          </Widget>

          <Widget.Description>Всего обращений: {total}</Widget.Description>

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
