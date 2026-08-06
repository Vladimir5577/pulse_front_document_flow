'use client';

import { FileText } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, Input, Label, ListBox, Select, Spinner, Switch, Table, TextField } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { Pagination } from '@/components/Pagination';
import { cn, formatDate } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { purchaseFiltersChanged, purchaseFiltersReset } from '@/redux/purchases/purchasesSlice';
import { fetchPurchaseList } from '@/redux/purchases/purchasesThunk';
import type { PurchaseFilters } from '@/types/features/purchases';

import { PurchaseDirectorView } from './PurchaseDirectorView';
import { PurchaseProgressCell } from './components/PurchaseProgressCell';
import { PurchaseSettingsDialog } from './components/PurchaseSettingsDialog';
import { PURCHASE_STATUS_CHOICES } from './constants';
import { formatPurchaseNumber, isPurchaseOverdue } from './utils';

const ALL_OPTION = { value: '', label: '— Все —' };

export default function Purchases() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { items, page, pageSize, total, filters, loading, error, detail } = useAppSelector((state) => state.purchases);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  /* Создавать заявки и видеть свои может любой пользователь. */
  const canCreate = true;
  const isDirector = userRoles.includes('ROLE_PURCHASE_DIRECTOR');
  /* Менеджер видит только свои заявки — колонка «Департамент» для него шум. */
  const showOrgColumn = userRoles.includes('ROLE_PURCHASE_DEPARTMENT');

  const [draftFilters, setDraftFilters] = useState<PurchaseFilters>(filters);

  useEffect(() => {
    void dispatch(fetchPurchaseList());
  }, [dispatch]);

  useEffect(() => {
    setDraftFilters(filters);
  }, [filters]);

  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));

  const handlePageChange = useCallback(
    (nextPage: number) => {
      void dispatch(fetchPurchaseList({ page: nextPage }));
    },
    [dispatch],
  );

  const handleApplyFilters = useCallback(() => {
    dispatch(purchaseFiltersChanged(draftFilters));
    void dispatch(fetchPurchaseList({ page: 1, filters: draftFilters }));
  }, [dispatch, draftFilters]);

  const handleResetFilters = useCallback(() => {
    dispatch(purchaseFiltersReset());
    void dispatch(fetchPurchaseList({
      page: 1,
      filters: { search: '', status: '', statuses: [], minAmount: null, asApprover: false },
    }));
  }, [dispatch]);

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
            <EmptyState.Title>Заявок пока нет</EmptyState.Title>
            <EmptyState.Description>
              {canCreate
                ? 'Создайте первую заявку на закупку.'
                : 'По текущим фильтрам заявки отсутствуют.'}
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <Table>
        <Table.ScrollContainer>
          <Table.Content aria-label="Список заявок на закупку">
            <Table.Header>
              <Table.Column isRowHeader>№</Table.Column>
              <Table.Column>Название</Table.Column>
              {showOrgColumn ? <Table.Column>Департамент</Table.Column> : null}
              <Table.Column className="w-[180px]">Прогресс</Table.Column>
              <Table.Column>Сумма, ₽</Table.Column>
              <Table.Column>Срок</Table.Column>
              <Table.Column>Исполнитель</Table.Column>
            </Table.Header>
            <Table.Body>
              {items.map((item) => {
                const overdue = isPurchaseOverdue(item.dueDate, item.status.value);
                return (
                  <Table.Row
                    key={item.id}
                    id={String(item.id)}
                    className="cursor-pointer"
                    onAction={() => router.push(`/purchases/${item.id}`)}
                  >
                    <Table.Cell className="text-muted text-xs">{item.id}</Table.Cell>
                    <Table.Cell className="font-medium">
                      <span className="flex items-center gap-2">
                        {item.title}
                        {item.priority.value === 'URGENT' ? (
                          <Chip size="sm" color="danger"
                            variant="primary"
                            className="text-white">
                            Срочно
                          </Chip>
                        ) : null}
                      </span>
                    </Table.Cell>
                    {showOrgColumn ? (
                      <Table.Cell className="text-muted text-sm">{item.organization.name ?? '—'}</Table.Cell>
                    ) : null}
                    <Table.Cell><PurchaseProgressCell status={item.status} /></Table.Cell>
                    <Table.Cell className="text-sm tabular-nums">{formatPurchaseNumber(item.totalAmount)}</Table.Cell>
                    <Table.Cell className={overdue ? 'text-danger text-sm font-medium' : 'text-muted text-sm'}>
                      {item.dueDate ? formatDate(item.dueDate) : '—'}
                    </Table.Cell>
                    <Table.Cell className="text-muted text-sm">{item.executor?.name ?? '—'}</Table.Cell>
                  </Table.Row>
                );
              })}
            </Table.Body>
          </Table.Content>
        </Table.ScrollContainer>
      </Table>
    );
  }, [items, loading, router, canCreate, showOrgColumn]);

  // Директору — сплит-вид со всплывающей панелью и тогглами согласования
  if (isDirector) {
    return <PurchaseDirectorView />;
  }

  return (
    <div className={cn(
      'flex w-full min-w-0 flex-col px-2 pt-3 pb-0 md:pl-6 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden',
      !!detail ? 'pr-0' : 'md:pr-6',
    )}>
      <Widget className="w-full">
        <Widget.Header className="flex h-auto flex-col gap-4 py-3 sm:flex-row sm:items-end sm:justify-between">
          <Widget.Title>Закупки</Widget.Title>
          <div className="flex flex-wrap items-center gap-2">
            <PurchaseSettingsDialog />
            {canCreate ? (
              <>
                <Button
                  variant="primary"
                  size="sm"
                  className="!bg-success hover:!bg-success/90"
                  onPress={() => router.push('/purchases/quick')}
                >
                  Быстрая заявка
                </Button>
                <Button variant="primary" size="sm" onPress={() => router.push('/purchases/new')}>
                  Создать заявку
                </Button>
              </>
            ) : null}
          </div>
        </Widget.Header>

        <Widget.Content className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <TextField>
              <Label>Поиск</Label>
              <Input
                aria-label="Поиск"
                value={draftFilters.search}
                onChange={(event) => setDraftFilters((prev) => ({ ...prev, search: event.target.value }))}
                placeholder="Номер или название"
              />
            </TextField>

            <Select
              className="w-full"
              value={draftFilters.status || null}
              onChange={(nextValue: Key | null) =>
                setDraftFilters((prev) => ({ ...prev, status: nextValue ? String(nextValue) : '' }))}
              aria-label="Статус"
            >
              <Label>Статус</Label>
              <Select.Trigger>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox aria-label="Список статусов">
                  <ListBox.Item id={ALL_OPTION.value} textValue={ALL_OPTION.label}>
                    {ALL_OPTION.label}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                  {PURCHASE_STATUS_CHOICES.map((choice) => (
                    <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
                      {choice.label}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>

            <div className="flex items-end gap-2 md:col-span-2 xl:col-span-2 xl:justify-end">
              <label className="mr-auto flex items-center gap-2 pb-2 text-sm xl:mr-0">
                <Switch
                  aria-label="Я согласант"
                  isSelected={draftFilters.asApprover}
                  onChange={(next) => {
                    const nextFilters = { ...draftFilters, asApprover: next };
                    setDraftFilters(nextFilters);
                    dispatch(purchaseFiltersChanged(nextFilters));
                    void dispatch(fetchPurchaseList({ page: 1, filters: nextFilters }));
                  }}
                >
                  <Switch.Content>
                    <Switch.Control>
                      <Switch.Thumb />
                    </Switch.Control>
                  </Switch.Content>
                </Switch>
                <span>Я согласант</span>
              </label>
              <Button variant="secondary" size="sm" onPress={handleResetFilters}>
                Сбросить
              </Button>
              <Button variant="primary" size="sm" onPress={handleApplyFilters}>
                Применить
              </Button>
            </div>
          </div>

          <Widget.Description>Всего заявок: {total}</Widget.Description>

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
