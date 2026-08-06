'use client';

import { CirclePlus, FileArrowLeft, Pencil, TrashBin } from '@gravity-ui/icons';
import { Button, Input, Label, SearchField, Skeleton, Table, TextField } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { Pagination } from '@/components/Pagination';
import { toast } from '@/components/Toast';
import { formatDate } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  inventoryFiltersChanged,
  inventoryUpdFiltersChanged,
} from '@/redux/inventory/inventorySlice';
import {
  deleteInventoryUpd,
  ensureInventoryReferences,
  fetchInventoryUpdList,
  saveInventoryUpd,
} from '@/redux/inventory/inventoryThunk';
import type { InventoryUpd } from '@/types/features/inventory';

import { InventoryBackLink } from '../components/InventoryBackLink';
import { InventorySheet } from '../components/InventorySheet';
import { OrganizationAssignDialog } from '@/features/Organizations/modals/OrganizationAssignDialog';
import { InventoryOrgPathCell } from '../components/InventoryOrgPathCell';
import { InventoryPickerField } from '../components/InventoryPickerField';
import { DEFAULT_INVENTORY_PAGE_SIZE, INVENTORY_ROLES } from '../constants';
import { InventoryUpdCard } from './InventoryUpdCard';

/** Пауза перед запросом при наборе — как в остальных списках модуля. */
const SEARCH_DEBOUNCE_MS = 400;

type FormState = {
  number: string;
  date: string;
  supplier: string;
  organizationId: string;
};

const EMPTY_FORM: FormState = { number: '', date: '', supplier: '', organizationId: '' };

/**
 * Документы поступления. Заводятся раньше позиций: по одному УПД приходит партия,
 * и документ должен существовать до того, как к нему привяжут первую вещь.
 *
 * Ответственного за категорию сюда пускает роль, но список у него пуст, а создание
 * вернёт 403 — поэтому кнопки прячем по canManage, который приходит с бэкенда.
 */
export default function InventoryUpd() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const confirmDialog = useConfirm();
  const { updList, updTotal, updPage, updFilters, updLoading, updError, updCanManage }
    = useAppSelector((state) => state.inventory);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canView = INVENTORY_ROLES.some((role) => userRoles.includes(role));

  const [searchDraft, setSearchDraft] = useState(updFilters.search);
  const [editing, setEditing] = useState<InventoryUpd | null>(null);
  const [isFormOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [isSubmitting, setSubmitting] = useState(false);
  const [isOrgPickerOpen, setOrgPickerOpen] = useState(false);
  const [organizationLabel, setOrganizationLabel] = useState<string | null>(null);
  const [openedUpdId, setOpenedUpdId] = useState<number | null>(null);

  const totalPages = Math.max(1, Math.ceil(updTotal / DEFAULT_INVENTORY_PAGE_SIZE));

  useEffect(() => {
    if (!canView) return;
    void dispatch(fetchInventoryUpdList(1));
    void dispatch(ensureInventoryReferences());
  }, [canView, dispatch]);

  useEffect(() => {
    if (searchDraft === updFilters.search) return;

    const timeoutId = window.setTimeout(() => {
      dispatch(inventoryUpdFiltersChanged({ search: searchDraft }));
      void dispatch(fetchInventoryUpdList(1));
    }, SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, searchDraft, updFilters.search]);

  const openCreate = useCallback(() => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  }, []);

  const openEdit = useCallback((upd: InventoryUpd) => {
    setEditing(upd);
    setForm({
      number: upd.number,
      date: upd.date,
      supplier: upd.supplier ?? '',
      organizationId: String(upd.organization.id),
    });
    setFormOpen(true);
  }, []);

  const canSubmit = form.number.trim() !== ''
    && form.date !== ''
    && (editing !== null || form.organizationId !== '');

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return;

    setSubmitting(true);
    try {
      await dispatch(saveInventoryUpd(editing?.id ?? null, {
        number: form.number.trim(),
        date: form.date,
        supplier: form.supplier.trim() || null,
        // Организация уходит только при заведении: у существующего документа она
        // не меняется — позиции уже проверялись на вхождение в её поддерево.
        ...(editing === null ? { organizationId: Number(form.organizationId) } : {}),
      }));
      toast.success(editing ? 'Документ обновлён' : 'Документ заведён');
      setFormOpen(false);
    } catch {
      // apiFetch уже показал тост с причиной отказа
    } finally {
      setSubmitting(false);
    }
  }, [canSubmit, dispatch, editing, form]);

  const handleDelete = useCallback(
    async (upd: InventoryUpd) => {
      const ok = await confirmDialog({
        title: 'Удалить документ?',
        message: `${upd.label} и все его файлы будут удалены, в том числе из хранилища. `
          + 'Если по документу уже числятся позиции, сервер откажет — сначала отвяжите их.',
        confirmLabel: 'Удалить',
        danger: true,
      });
      if (!ok) return;

      try {
        await dispatch(deleteInventoryUpd(upd.id));
        toast.success('Документ удалён');
      } catch {
        // apiFetch уже показал тост с причиной отказа
      }
    },
    [confirmDialog, dispatch],
  );

  /** Позиции документа показывает обычный список имущества — фильтром по документу. */
  const handleShowItems = useCallback(
    (updId: number) => {
      dispatch(inventoryFiltersChanged({ updId: String(updId) }));
      setOpenedUpdId(null);
      router.push('/inventory/all');
    },
    [dispatch, router],
  );

  if (!canView) {
    return <div className="text-danger p-4 text-sm">Недостаточно прав для просмотра документов.</div>;
  }

  return (
    <div className="flex w-full min-w-0 flex-col px-2 pt-3 pb-0 md:px-6">
      <InventoryBackLink />
      <Widget className="flex w-full min-w-0 flex-col gap-4 p-4">
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <div className="min-w-0 flex-1">
            <Widget.Title>Документы поступления</Widget.Title>
            <p className="text-muted text-xs">
              УПД заводится до позиций: по одному документу приходит партия, и скан хранится
              в одном экземпляре, а не копией у каждой вещи.
            </p>
          </div>
          {updCanManage ? (
            <ButtonIcon label="Завести документ" size="md" variant="secondary" onPress={openCreate}>
              <CirclePlus className="text-accent size-4" />
            </ButtonIcon>
          ) : null}
        </div>

        <SearchField
          aria-label="Поиск документа"
          className="w-full sm:max-w-sm"
          value={searchDraft}
          onChange={setSearchDraft}
        >
          <SearchField.Group className="w-full">
            <SearchField.SearchIcon />
            <SearchField.Input placeholder="Номер документа или поставщик" />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField>

        {updError ? (
          <p className="text-danger shrink-0 text-sm" role="alert">
            {updError}
          </p>
        ) : null}

        {updLoading && updList.length === 0 ? (
          <div className="space-y-1 px-2 py-3" aria-hidden>
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="flex items-center gap-4 py-2.5">
                <Skeleton className="h-4 w-32 rounded" />
                <Skeleton className="h-4 w-48 max-w-full flex-1 rounded" />
                <Skeleton className="h-4 w-28 rounded" />
              </div>
            ))}
          </div>
        ) : null}

        {!updLoading && updList.length === 0 ? (
          <EmptyState>
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                <FileArrowLeft className="size-6" />
              </EmptyState.Media>
              <EmptyState.Title>
                {updCanManage ? 'Документов пока нет' : 'Документами распоряжается администратор'}
              </EmptyState.Title>
              <EmptyState.Description>
                {updCanManage
                  ? 'Заведите первый УПД, потом привяжите к нему позиции при заведении имущества.'
                  : 'Вы отвечаете за категорию, а документы поступления ведёт администратор организации. Номер и дата видны на карточке вашей позиции.'}
              </EmptyState.Description>
            </EmptyState.Header>
            {updCanManage ? (
              <EmptyState.Content>
                <Button variant="primary" size="sm" onPress={openCreate}>
                  Завести документ
                </Button>
              </EmptyState.Content>
            ) : null}
          </EmptyState>
        ) : null}

        {updList.length > 0 ? (
          <Table variant="primary">
            <Table.ScrollContainer className="overflow-x-auto">
              <Table.Content aria-label="Документы поступления" className="w-full min-w-[720px]">
                <Table.Header className="[&_th]:bg-surface-secondary">
                  <Table.Column isRowHeader className="w-[160px]">Номер</Table.Column>
                  <Table.Column className="w-[120px]">Дата</Table.Column>
                  <Table.Column>Поставщик</Table.Column>
                  <Table.Column className="w-[200px]">Организация</Table.Column>
                  <Table.Column className="w-[90px]">Действия</Table.Column>
                </Table.Header>
                <Table.Body>
                  {updList.map((upd) => (
                    <Table.Row
                      key={upd.id}
                      id={String(upd.id)}
                      className="cursor-pointer"
                      onAction={() => setOpenedUpdId(upd.id)}
                    >
                      <Table.Cell className="font-medium">{upd.number}</Table.Cell>
                      <Table.Cell className="text-muted text-sm">{formatDate(upd.date)}</Table.Cell>
                      <Table.Cell className="text-muted text-sm">{upd.supplier ?? '—'}</Table.Cell>
                      <Table.Cell>
                        <InventoryOrgPathCell
                          path={upd.organization.path}
                          name={upd.organization.name}
                        />
                      </Table.Cell>
                      <Table.Cell>
                        {updCanManage ? (
                          <div className="flex gap-1">
                            <ButtonIcon
                              label="Изменить документ"
                              size="sm"
                              variant="ghost"
                              onPress={() => openEdit(upd)}
                            >
                              <Pencil className="size-4" />
                            </ButtonIcon>
                            <ButtonIcon
                              label="Удалить документ"
                              size="sm"
                              variant="ghost"
                              onPress={() => void handleDelete(upd)}
                            >
                              <TrashBin className="size-4" />
                            </ButtonIcon>
                          </div>
                        ) : null}
                      </Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table.Content>
            </Table.ScrollContainer>
          </Table>
        ) : null}

        {totalPages > 1 ? (
          <Pagination
            currentPage={updPage}
            totalPages={totalPages}
            totalItems={updTotal}
            itemsPerPage={DEFAULT_INVENTORY_PAGE_SIZE}
            isLoading={updLoading}
            onPageChange={(nextPage) => void dispatch(fetchInventoryUpdList(nextPage))}
          />
        ) : null}
      </Widget>

      <InventorySheet
        isOpen={isFormOpen}
        title={editing ? 'Изменение документа' : 'Новый документ'}
        hint={editing
          ? 'Организация не меняется: позиции уже привязаны с проверкой по её дереву.'
          : 'Документ заводится до позиций — потом к нему привязывается имущество.'}
        canSubmit={canSubmit}
        isSubmitting={isSubmitting}
        onOpenChange={setFormOpen}
        onSubmit={() => void handleSubmit()}
      >
        <div className="flex flex-col gap-4">
          {editing === null ? (
            <InventoryPickerField
              label="Организация-получатель *"
              value={form.organizationId ? organizationLabel : null}
              placeholder="Организация не выбрана"
              hint="Потом её не сменить: позиции привязываются с проверкой по этому дереву"
              onOpen={() => setOrgPickerOpen(true)}
            />
          ) : null}

          <TextField isRequired className="w-full">
            <Label>Номер *</Label>
            <Input
              fullWidth
              value={form.number}
              placeholder="Например: УТ-1043"
              onChange={(event) =>
                setForm((prev) => ({ ...prev, number: event.target.value }))}
            />
          </TextField>

          <TextField isRequired className="w-full">
            <Label>Дата документа *</Label>
            <Input
              fullWidth
              type="date"
              value={form.date}
              onChange={(event) => setForm((prev) => ({ ...prev, date: event.target.value }))}
            />
          </TextField>

          <TextField className="w-full">
            <Label>Поставщик</Label>
            <Input
              fullWidth
              value={form.supplier}
              placeholder="Можно не заполнять"
              onChange={(event) =>
                setForm((prev) => ({ ...prev, supplier: event.target.value }))}
            />
          </TextField>
        </div>
      </InventorySheet>

      <OrganizationAssignDialog
        title="Организация-получатель"
        isOpen={isOrgPickerOpen}
        onAssign={(org) => {
          if (!org) return;
          setOrganizationLabel(org.path);
          setForm((prev) => ({ ...prev, organizationId: String(org.id) }));
        }}
        onOpenChange={setOrgPickerOpen}
      />

      <InventoryUpdCard
        updId={openedUpdId}
        canManage={updCanManage}
        onOpenChange={(open) => !open && setOpenedUpdId(null)}
        onShowItems={handleShowItems}
      />
    </div>
  );
}
