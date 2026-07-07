'use client';

import { Briefcase } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, Input, Label, ListBox, Select, Spinner, Table, TextField } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { Pagination } from '@/components/Pagination';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { vacancyFiltersChanged, vacancyFiltersReset } from '@/redux/vacancies/vacancySlice';
import { fetchVacancyList } from '@/redux/vacancies/vacancyThunk';
import type { VacancyFilters } from '@/types/features/vacancies';

import {
  VACANCY_CITY_CHOICES,
  VACANCY_EMPLOYMENT_TYPE_CHOICES,
  VACANCY_EXPERIENCE_CHOICES,
  VACANCY_PUBLISHED_CHOICES,
} from './constants';

const ALL_OPTION = { value: '', label: '— Все —' };

export default function Vacancies() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { items, page, pageSize, total, filters, loading, error } = useAppSelector((state) => state.vacancies);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canManageVacancies = userRoles.includes('ROLE_HR') || userRoles.includes('ROLE_ADMIN');

  const [draftFilters, setDraftFilters] = useState<VacancyFilters>(filters);

  useEffect(() => {
    void dispatch(fetchVacancyList());
  }, [dispatch]);

  useEffect(() => {
    setDraftFilters(filters);
  }, [filters]);

  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));

  const handlePageChange = useCallback(
    (nextPage: number) => {
      void dispatch(fetchVacancyList({ page: nextPage }));
    },
    [dispatch],
  );

  const handleDraftFilterChange = useCallback((patch: Partial<VacancyFilters>) => {
    setDraftFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleApplyFilters = useCallback(() => {
    dispatch(vacancyFiltersChanged(draftFilters));
    void dispatch(fetchVacancyList({ page: 1, filters: draftFilters }));
  }, [dispatch, draftFilters]);

  const handleResetFilters = useCallback(() => {
    dispatch(vacancyFiltersReset());
    void dispatch(fetchVacancyList({ page: 1, filters: {
      search: '',
      city: '',
      employmentType: '',
      experience: '',
      isPublished: '',
    } }));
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
              <Briefcase className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>Вакансий не найдено</EmptyState.Title>
            <EmptyState.Description>
              По текущим фильтрам вакансии отсутствуют.
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <Table aria-label="Список вакансий">
        <Table.Header>
          <Table.Column isRowHeader>ID</Table.Column>
          <Table.Column>Название</Table.Column>
          <Table.Column>Зарплата</Table.Column>
          <Table.Column>Город</Table.Column>
          <Table.Column>Занятость</Table.Column>
          <Table.Column>Опыт</Table.Column>
          <Table.Column>Статус</Table.Column>
          <Table.Column>Дата</Table.Column>
        </Table.Header>
        <Table.Body>
          {items.map((item) => (
            <Table.Row
              key={item.id}
              id={String(item.id)}
              className="cursor-pointer"
              onAction={() => router.push(`/vacancies/${item.id}`)}
            >
              <Table.Cell className="text-muted text-xs">{item.id}</Table.Cell>
              <Table.Cell className="font-medium">{item.title}</Table.Cell>
              <Table.Cell className="text-muted text-sm">{item.salary ?? '—'}</Table.Cell>
              <Table.Cell>{item.city.label}</Table.Cell>
              <Table.Cell className="text-muted text-sm">{item.employmentType.label}</Table.Cell>
              <Table.Cell className="text-muted text-sm">{item.experience.label}</Table.Cell>
              <Table.Cell>
                <Chip size="sm" color={item.isPublished ? 'success' : 'default'} variant="soft">
                  {item.isPublished ? 'Опубликована' : 'Скрыта'}
                </Chip>
              </Table.Cell>
              <Table.Cell className="text-muted text-xs">
                {formatDateTimeHumanized(item.createdAt)}
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
    );
  }, [items, loading, router]);

  if (!canManageVacancies) {
    return (
      <div className="p-4 text-sm text-danger">
        Недостаточно прав для просмотра вакансий.
      </div>
    );
  }

  return (
    <div className="p-2 md:p-6">
      <Widget className="w-full">
        <Widget.Header className="flex h-auto flex-col gap-4 py-3 sm:flex-row sm:items-end sm:justify-between">
          <Widget.Title>Все вакансии</Widget.Title>
          <Button variant="primary" size="sm" onPress={() => router.push('/vacancies/create')}>
            Добавить вакансию
          </Button>
        </Widget.Header>

        <Widget.Content className="space-y-4">
          <Widget className="w-full">
            <Widget.Header>
              <Widget.Title>Фильтры</Widget.Title>
            </Widget.Header>
            <Widget.Content className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
                <TextField>
                  <Label>Поиск</Label>
                  <Input
                    value={draftFilters.search}
                    onChange={(event) => handleDraftFilterChange({ search: event.target.value })}
                    placeholder="Название или описание"
                  />
                </TextField>

                {renderFilterSelect('Город', draftFilters.city, (value) => handleDraftFilterChange({ city: value }), VACANCY_CITY_CHOICES)}
                {renderFilterSelect(
                  'Занятость',
                  draftFilters.employmentType,
                  (value) => handleDraftFilterChange({ employmentType: value }),
                  VACANCY_EMPLOYMENT_TYPE_CHOICES,
                )}
                {renderFilterSelect(
                  'Опыт',
                  draftFilters.experience,
                  (value) => handleDraftFilterChange({ experience: value }),
                  VACANCY_EXPERIENCE_CHOICES,
                )}
                {renderFilterSelect(
                  'Статус',
                  draftFilters.isPublished,
                  (value) => handleDraftFilterChange({ isPublished: value }),
                  VACANCY_PUBLISHED_CHOICES,
                )}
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

          <Widget.Description>Всего вакансий: {total}</Widget.Description>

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
