'use client';

import { CirclePlus, Pencil, Persons, TrashBin } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, Label, ListBox, Select, Skeleton, Table } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useCallback, useEffect, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  createInventoryAccess,
  deleteInventoryAccess,
  ensureInventoryReferences,
  fetchInventoryAccess,
  updateInventoryAccess,
} from '@/redux/inventory/inventoryThunk';
import type { InventoryAccess } from '@/types/features/inventory';

import { InventorySheet } from '../components/InventorySheet';
import { InventoryOrgPathCell } from '../components/InventoryOrgPathCell';
import { InventoryOrganizationPickerModal } from '../components/InventoryOrganizationPickerModal';
import { InventoryPickerField } from '../components/InventoryPickerField';
import { InventoryUserPickerModal } from '../components/InventoryUserPickerModal';
import { INVENTORY_ROLES } from '../constants';
import { findOrganizationPath } from '../organizationTree';
import { formatUserFull } from '../utils';

const ORG_ADMIN_OPTION = 'org_admin';

/**
 * Кто и что администрирует в инвентаризации. Привязка без категории — админ всей
 * организации, с категорией — ответственный за неё. Роль ROLE_INVENTORY_MANAGER
 * выдаётся и снимается вместе с привязкой на стороне бэкенда.
 */
export default function InventoryAccessScreen() {
  const dispatch = useAppDispatch();
  const { accessRows, accessLoading, accessCanManage, categories, organizations } = useAppSelector(
    (state) => state.inventory,
  );
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canView = INVENTORY_ROLES.some((role) => userRoles.includes(role));
  const confirmDialog = useConfirm();

  const [isDialogOpen, setDialogOpen] = useState(false);
  const [organizationId, setOrganizationId] = useState('');
  const [userId, setUserId] = useState('');
  const [userName, setUserName] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState<string>(ORG_ADMIN_OPTION);
  const [isSubmitting, setSubmitting] = useState(false);
  const [isOrgPickerOpen, setOrgPickerOpen] = useState(false);
  const [isUserPickerOpen, setUserPickerOpen] = useState(false);
  /** Правка зоны ответственности существующей привязки; null — диалог закрыт. */
  const [editing, setEditing] = useState<InventoryAccess | null>(null);
  const [editingCategoryId, setEditingCategoryId] = useState<string>(ORG_ADMIN_OPTION);

  useEffect(() => {
    if (!canView) return;
    void dispatch(fetchInventoryAccess());
    void dispatch(ensureInventoryReferences());
  }, [canView, dispatch]);

  // Смена организации обнуляет сотрудника: список зависит от неё.
  useEffect(() => {
    setUserId('');
    setUserName(null);
  }, [organizationId]);

  const handleSubmit = useCallback(async () => {
    if (!organizationId || !userId) return;

    setSubmitting(true);
    try {
      await dispatch(
        createInventoryAccess({
          userId: Number(userId),
          organizationId: Number(organizationId),
          categoryId: categoryId === ORG_ADMIN_OPTION ? null : Number(categoryId),
        }),
      );
      toast.success('Доступ выдан');
      setDialogOpen(false);
      setUserId('');
      setUserName(null);
      setCategoryId(ORG_ADMIN_OPTION);
    } catch {
      // apiFetch уже показал тост с причиной отказа
    } finally {
      setSubmitting(false);
    }
  }, [categoryId, dispatch, organizationId, userId]);

  const openEdit = useCallback((row: InventoryAccess) => {
    setEditing(row);
    setEditingCategoryId(row.category ? String(row.category.id) : ORG_ADMIN_OPTION);
  }, []);

  const handleEditSubmit = useCallback(async () => {
    if (!editing) return;

    setSubmitting(true);
    try {
      await dispatch(
        updateInventoryAccess(
          editing.id,
          editingCategoryId === ORG_ADMIN_OPTION ? null : Number(editingCategoryId),
        ),
      );
      toast.success('Зона ответственности изменена');
      setEditing(null);
    } catch {
      // apiFetch уже показал тост с причиной отказа
    } finally {
      setSubmitting(false);
    }
  }, [dispatch, editing, editingCategoryId]);

  // Отзыв ничем не прикрыт на бэкенде: привязка удаляется сразу, а если она была
  // последней — с человека снимается ещё и роль в системе. Промах по иконке в узкой
  // колонке действий стоит слишком дорого, поэтому спрашиваем.
  const handleDelete = useCallback(
    async (row: InventoryAccess) => {
      const ok = await confirmDialog({
        title: 'Отозвать доступ?',
        message: `${formatUserFull(row.user)} потеряет доступ к организации `
          + `«${row.organization.path ?? row.organization.name}» и её дочерним. `
          + 'Если это последняя привязка сотрудника, снимется и роль в системе.',
        confirmLabel: 'Отозвать',
        danger: true,
      });
      if (!ok) return;

      try {
        await dispatch(deleteInventoryAccess(row.id));
        toast.success('Доступ отозван');
      } catch {
        // apiFetch уже показал тост с причиной отказа
      }
    },
    [confirmDialog, dispatch],
  );

  if (!canView) {
    return <div className="p-4 text-sm text-danger">Недостаточно прав для просмотра доступов.</div>;
  }

  return (
    <div className="flex w-full min-w-0 flex-col px-2 pt-3 pb-0 md:px-6">
      <Widget className="flex w-full min-w-0 flex-col gap-4 p-4">
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <div className="min-w-0 flex-1">
            <Widget.Title>Доступы в инвентаризации</Widget.Title>
            <p className="text-muted text-xs">
              Доступ к организации распространяется на все её дочерние. Роль в системе
              выдаётся и снимается автоматически вместе с привязкой.
            </p>
          </div>
          {accessCanManage ? (
            <ButtonIcon
              label="Выдать доступ"
              size="md"
              variant="secondary"
              onPress={() => setDialogOpen(true)}
            >
              <CirclePlus className="text-accent size-4" />
            </ButtonIcon>
          ) : null}
        </div>

        {accessLoading && accessRows.length === 0 ? (
          <div className="space-y-1 px-2 py-3" aria-hidden>
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="flex items-center gap-4 py-2.5">
                <Skeleton className="h-4 w-40 rounded" />
                <Skeleton className="h-4 w-48 max-w-full flex-1 rounded" />
                <Skeleton className="h-6 w-28 rounded-full" />
              </div>
            ))}
          </div>
        ) : null}

        {/*
          Два разных пустых состояния. Ответственному за категорию роль открывает экран,
          но управлять доступами он не может: список приходит пустым, а выдача вернёт 403.
          Обещать ему «назначьте администратора» и показывать кнопку — врать.
        */}
        {!accessLoading && accessRows.length === 0 ? (
          <EmptyState>
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                <Persons className="size-6" />
              </EmptyState.Media>
              <EmptyState.Title>
                {accessCanManage ? 'Доступы не выданы' : 'Доступами распоряжается администратор'}
              </EmptyState.Title>
              <EmptyState.Description>
                {accessCanManage
                  ? 'Назначьте администратора инвентаризации на организацию либо ответственного за категорию.'
                  : 'Вы отвечаете за категорию, а выдавать и отзывать доступы может только администратор организации. Обратитесь к нему, если нужны права шире.'}
              </EmptyState.Description>
            </EmptyState.Header>
            {accessCanManage ? (
              <EmptyState.Content>
                <Button variant="primary" size="sm" onPress={() => setDialogOpen(true)}>
                  Выдать доступ
                </Button>
              </EmptyState.Content>
            ) : null}
          </EmptyState>
        ) : null}

        {accessRows.length > 0 ? (
          <Table variant="primary">
            <Table.ScrollContainer className="overflow-x-auto">
              <Table.Content aria-label="Доступы в инвентаризации" className="w-full min-w-[640px]">
                <Table.Header className="[&_th]:bg-surface-secondary">
                  <Table.Column isRowHeader>Сотрудник</Table.Column>
                  <Table.Column className="w-[200px]">Организация</Table.Column>
                  <Table.Column className="w-[190px]">Зона ответственности</Table.Column>
                  <Table.Column className="w-[90px]">Действия</Table.Column>
                </Table.Header>
                <Table.Body>
                  {accessRows.map((row) => (
                    <Table.Row key={row.id} id={String(row.id)}>
                      <Table.Cell className="font-medium">{formatUserFull(row.user)}</Table.Cell>
                      <Table.Cell>
                        <InventoryOrgPathCell
                          path={row.organization.path}
                          name={row.organization.name}
                        />
                      </Table.Cell>
                      <Table.Cell>
                        <Chip
                          size="sm"
                          color={row.isOrganizationAdmin ? 'accent' : 'default'}
                          variant="soft"
                        >
                          <Chip.Label>
                            {row.isOrganizationAdmin
                              ? 'Вся организация'
                              : (row.category?.name ?? '—')}
                          </Chip.Label>
                        </Chip>
                      </Table.Cell>
                      <Table.Cell>
                        <div className="flex gap-1">
                          <ButtonIcon
                            label="Изменить зону ответственности"
                            size="sm"
                            variant="ghost"
                            onPress={() => openEdit(row)}
                          >
                            <Pencil className="size-4" />
                          </ButtonIcon>
                          <ButtonIcon
                            label="Отозвать доступ"
                            size="sm"
                            variant="ghost"
                            onPress={() => void handleDelete(row)}
                          >
                            <TrashBin className="size-4" />
                          </ButtonIcon>
                        </div>
                      </Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table.Content>
            </Table.ScrollContainer>
          </Table>
        ) : null}
      </Widget>

      <InventorySheet
        isOpen={isDialogOpen}
        title="Выдать доступ"
        hint="Доступ действует на всё поддерево организации. Роль в системе выдаётся автоматически вместе с первой привязкой."
        submitLabel="Выдать"
        canSubmit={Boolean(organizationId) && Boolean(userId)}
        isSubmitting={isSubmitting}
        onOpenChange={setDialogOpen}
        onSubmit={() => void handleSubmit()}
      >
        <div className="flex flex-col gap-4">
          <InventoryPickerField
            label="Организация"
            value={organizationId ? findOrganizationPath(organizations, organizationId) : null}
            placeholder="Организация не выбрана"
            hint="Доступ распространится и на дочерние организации"
            onOpen={() => setOrgPickerOpen(true)}
          />

          <InventoryPickerField
            label="Сотрудник"
            value={userName}
            placeholder={
              organizationId ? 'Сотрудник не выбран' : 'Сначала выберите организацию'
            }
            disabled={!organizationId}
            onOpen={() => setUserPickerOpen(true)}
          />

          <Select
            className="w-full"
            value={categoryId}
            onChange={(next: Key | null) =>
              setCategoryId(next ? String(next) : ORG_ADMIN_OPTION)}
            aria-label="Зона ответственности"
          >
            <Label>Зона ответственности</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                <ListBox.Item id={ORG_ADMIN_OPTION} textValue="Вся организация">
                  Вся организация
                  <ListBox.ItemIndicator />
                </ListBox.Item>
                {categories.map((category) => (
                  <ListBox.Item
                    key={category.id}
                    id={String(category.id)}
                    textValue={category.name}
                  >
                    {category.name}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        </div>
      </InventorySheet>

      <InventorySheet
        isOpen={editing !== null}
        title="Зона ответственности"
        hint="Сотрудника и организацию здесь не меняют: это уже другой доступ — отзовите этот и выдайте новый."
        isSubmitting={isSubmitting}
        onOpenChange={(open) => !open && setEditing(null)}
        onSubmit={() => void handleEditSubmit()}
      >
        <div className="flex flex-col gap-4">
          <div className="text-sm">
            <p className="font-medium">{editing ? formatUserFull(editing.user) : ''}</p>
            <p className="text-muted text-xs">
              {editing ? (editing.organization.path ?? editing.organization.name) : ''}
            </p>
          </div>

          <Select
            className="w-full"
            value={editingCategoryId}
            onChange={(next: Key | null) =>
              setEditingCategoryId(next ? String(next) : ORG_ADMIN_OPTION)}
            aria-label="Зона ответственности"
          >
            <Label>Зона ответственности</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                <ListBox.Item id={ORG_ADMIN_OPTION} textValue="Вся организация">
                  Вся организация
                  <ListBox.ItemIndicator />
                </ListBox.Item>
                {categories.map((category) => (
                  <ListBox.Item
                    key={category.id}
                    id={String(category.id)}
                    textValue={category.name}
                  >
                    {category.name}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        </div>
      </InventorySheet>

      <InventoryOrganizationPickerModal
        title="Организация для доступа"
        isOpen={isOrgPickerOpen}
        value={organizationId}
        onApply={setOrganizationId}
        onOpenChange={setOrgPickerOpen}
      />

      <InventoryUserPickerModal
        title="Кому выдать доступ"
        isOpen={isUserPickerOpen}
        value={userId}
        defaultOrganizationId={organizationId ? Number(organizationId) : null}
        onApply={(nextUserId, user) => {
          setUserId(nextUserId);
          setUserName(user ? formatUserFull(user) : null);
        }}
        onOpenChange={setUserPickerOpen}
      />
    </div>
  );
}
