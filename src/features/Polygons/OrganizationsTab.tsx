'use client';

import {
  ArrowRotateRight,
  Briefcase,
  FunnelXmark,
  Pencil,
  Plus,
  TrashBin,
} from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, SearchField, Skeleton, Table } from '@heroui/react';
import { EmptyState, Segment } from '@heroui-pro/react';
import { useCallback, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  deletePolygonOrganization,
  fetchPolygonOrganizations,
} from '@/redux/polygons/polygonsThunk';
import type { TkoOrganizationItem } from '@/types/features/polygons';

import { ALL_FILTER_KEY, ORGANIZATION_ACTIVITY_TABS } from './constants';
import { OrganizationFormDialog } from './OrganizationFormDialog';

const COLUMNS = [
  { id: 'name', name: 'Название', className: 'min-w-[240px]' },
  { id: 'inn', name: 'ИНН', className: 'w-[140px]' },
  { id: 'phone', name: 'Телефон', className: 'min-w-[160px]' },
  { id: 'source', name: 'Источник', className: 'w-[140px]' },
  { id: 'vehicles', name: 'ТС', className: 'w-[80px]' },
  { id: 'status', name: 'Статус', className: 'w-[130px]' },
  { id: 'actions', name: '', className: 'w-[96px]' },
] as const;

function TableSkeleton() {
  return (
    <div className="space-y-2 px-2 py-3" aria-hidden>
      {Array.from({ length: 6 }).map((_, idx) => (
        <div key={idx} className="flex items-center gap-4 py-2">
          <Skeleton className="h-4 flex-1 rounded" />
          <Skeleton className="h-4 w-28 rounded" />
          <Skeleton className="h-4 w-32 rounded" />
          <Skeleton className="h-5 w-24 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function OrganizationsTab() {
  const dispatch = useAppDispatch();
  const confirm = useConfirm();
  const { organizations, organizationsLoading, organizationsError } = useAppSelector(
    (state) => state.polygons,
  );

  const [search, setSearch] = useState('');
  const [activityFilter, setActivityFilter] = useState<string>(ALL_FILTER_KEY);
  const [editingOrg, setEditingOrg] = useState<TkoOrganizationItem | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const refresh = useCallback(() => {
    void dispatch(fetchPolygonOrganizations());
  }, [dispatch]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return organizations.filter((org) => {
      if (activityFilter === 'active' && !org.is_active) return false;
      if (activityFilter === 'inactive' && org.is_active) return false;
      if (!q) return true;
      return (
        org.name.toLowerCase().includes(q) ||
        (org.inn ?? '').toLowerCase().includes(q) ||
        (org.phone ?? '').toLowerCase().includes(q)
      );
    });
  }, [activityFilter, organizations, search]);

  const hasFilters = Boolean(search.trim() || activityFilter !== ALL_FILTER_KEY);

  const handleResetFilters = useCallback(() => {
    setSearch('');
    setActivityFilter(ALL_FILTER_KEY);
  }, []);

  const handleCreate = useCallback(() => {
    setEditingOrg(null);
    setFormOpen(true);
  }, []);

  const handleEdit = useCallback((org: TkoOrganizationItem) => {
    setEditingOrg(org);
    setFormOpen(true);
  }, []);

  const handleDelete = useCallback(
    async (org: TkoOrganizationItem) => {
      if (org.vehicles_count > 0) return;

      const ok = await confirm({
        title: `Удалить организацию «${org.name}»?`,
        message: 'Организация будет безвозвратно удалена из справочника полигонов.',
        confirmLabel: 'Удалить',
        cancelLabel: 'Отмена',
        danger: true,
      });
      if (!ok) return;

      setDeletingId(org.id);
      try {
        await dispatch(deletePolygonOrganization(org.id));
        toast.success(`Организация «${org.name}» удалена`);
        refresh();
      } catch {
        // apiFetch уже показал тост
      } finally {
        setDeletingId(null);
      }
    },
    [confirm, dispatch, refresh],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <SearchField
          aria-label="Поиск организации"
          className="w-full sm:w-80"
          value={search}
          variant="primary"
          onChange={setSearch}
        >
          <SearchField.Group className="w-full">
            <SearchField.SearchIcon />
            <SearchField.Input className="w-full" placeholder="Название, ИНН или телефон" />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField>

        <div className="flex flex-wrap items-center gap-2 sm:ms-auto">
          {hasFilters ? (
            <Button size="sm" variant="tertiary" onPress={handleResetFilters}>
              <FunnelXmark className="size-4" />
              Сбросить
            </Button>
          ) : null}
          <ButtonIcon
            isPending={organizationsLoading}
            label="Обновить список организаций"
            size="md"
            variant="secondary"
            onPress={refresh}
          >
            <ArrowRotateRight className="size-4" />
          </ButtonIcon>
          <Button size="sm" variant="primary" onPress={handleCreate}>
            <Plus className="size-4" />
            Добавить организацию
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segment
          aria-label="Фильтр по активности организаций"
          className="w-full sm:w-auto"
          selectedKey={activityFilter}
          size="sm"
          onSelectionChange={(key: Key) => setActivityFilter(String(key))}
        >
          {ORGANIZATION_ACTIVITY_TABS.map((tab) => (
            <Segment.Item
              key={tab.value}
              className="min-w-fit flex-1 sm:flex-initial"
              id={tab.value}
            >
              {tab.label}
            </Segment.Item>
          ))}
        </Segment>

        <p className="text-muted text-sm">
          {hasFilters ? (
            <>
              Показано:{' '}
              <strong className="text-foreground tabular-nums">
                {filtered.length.toLocaleString('ru-RU')}
              </strong>{' '}
              из{' '}
              <strong className="text-foreground tabular-nums">
                {organizations.length.toLocaleString('ru-RU')}
              </strong>
            </>
          ) : (
            <>
              Всего организаций:{' '}
              <strong className="text-foreground tabular-nums">
                {organizations.length.toLocaleString('ru-RU')}
              </strong>
            </>
          )}
        </p>
      </div>

      {organizationsError ? (
        <p className="text-danger text-sm" role="alert">
          {organizationsError}
        </p>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {organizationsLoading && organizations.length === 0 ? (
          <TableSkeleton />
        ) : !organizationsLoading && filtered.length === 0 ? (
          <EmptyState>
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                {hasFilters ? <FunnelXmark className="size-6" /> : <Briefcase className="size-6" />}
              </EmptyState.Media>
              <EmptyState.Title>
                {hasFilters ? 'Организации не найдены' : 'Справочник организаций пуст'}
              </EmptyState.Title>
              <EmptyState.Description>
                {hasFilters
                  ? 'Измените условия поиска или сбросьте фильтры.'
                  : 'Добавьте филиалы и сторонних перевозчиков, чтобы привязывать к ним автомобили.'}
              </EmptyState.Description>
            </EmptyState.Header>
            <EmptyState.Content>
              {hasFilters ? (
                <Button size="sm" variant="secondary" onPress={handleResetFilters}>
                  Сбросить фильтры
                </Button>
              ) : (
                <Button size="sm" variant="primary" onPress={handleCreate}>
                  <Plus className="size-4" />
                  Добавить организацию
                </Button>
              )}
            </EmptyState.Content>
          </EmptyState>
        ) : (
          <Table variant="primary" className="p-0">
            <Table.ScrollContainer className="overflow-x-auto">
              <Table.Content
                aria-label="Справочник организаций полигонов"
                className="w-full min-w-[820px]"
              >
                <Table.Header
                  className="[&_th]:bg-surface-secondary [&_th]:sticky [&_th]:top-0 [&_th]:z-10"
                  columns={COLUMNS}
                >
                  {(column) => (
                    <Table.Column
                      id={column.id}
                      className={column.className}
                      isRowHeader={column.id === 'name'}
                    >
                      {column.name}
                    </Table.Column>
                  )}
                </Table.Header>
                <Table.Body>
                  {filtered.map((org, idx) => (
                    <Table.Row
                      key={org.id}
                      id={String(org.id)}
                      className={idx === filtered.length - 1 ? '[&_td]:border-b-0' : undefined}
                    >
                      <Table.Cell>
                        <span className="text-foreground text-sm font-medium">{org.name}</span>
                      </Table.Cell>
                      <Table.Cell>
                        <span className="text-foreground font-mono text-sm">
                          {org.inn || '—'}
                        </span>
                      </Table.Cell>
                      <Table.Cell>
                        <span className="text-foreground text-sm">{org.phone || '—'}</span>
                      </Table.Cell>
                      <Table.Cell>
                        {org.dsk_org_id !== null ? (
                          <Chip color="accent" size="sm" variant="soft">
                            <Chip.Label>ДСК #{org.dsk_org_id}</Chip.Label>
                          </Chip>
                        ) : (
                          <Chip color="default" size="sm" variant="soft">
                            <Chip.Label>Сторонняя</Chip.Label>
                          </Chip>
                        )}
                      </Table.Cell>
                      <Table.Cell>
                        <span className="text-foreground text-sm tabular-nums">
                          {org.vehicles_count}
                        </span>
                      </Table.Cell>
                      <Table.Cell>
                        <Chip color={org.is_active ? 'success' : 'default'} size="sm" variant="soft">
                          <Chip.Label>{org.is_active ? 'Активна' : 'Неактивна'}</Chip.Label>
                        </Chip>
                      </Table.Cell>
                      <Table.Cell>
                        <div className="flex items-center justify-end gap-1">
                          <ButtonIcon
                            label="Редактировать"
                            size="sm"
                            variant="ghost"
                            onPress={() => handleEdit(org)}
                          >
                            <Pencil className="size-4" />
                          </ButtonIcon>
                          <ButtonIcon
                            isDisabled={org.vehicles_count > 0}
                            isPending={deletingId === org.id}
                            label={
                              org.vehicles_count > 0
                                ? 'Нельзя удалить: есть привязанные ТС'
                                : 'Удалить'
                            }
                            size="sm"
                            variant="ghost"
                            onPress={() => void handleDelete(org)}
                          >
                            <TrashBin className="text-danger size-4" />
                          </ButtonIcon>
                        </div>
                      </Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table.Content>
            </Table.ScrollContainer>
          </Table>
        )}
      </div>

      <OrganizationFormDialog
        isOpen={formOpen}
        organization={editingOrg}
        onOpenChange={setFormOpen}
        onSaved={refresh}
      />
    </div>
  );
}
