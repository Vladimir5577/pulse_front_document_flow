'use client';

import { Pencil, Tag, TrashBin } from '@gravity-ui/icons';
import { Button, Input, Label, Skeleton, Table, TextField } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import {
  DocumentRowContextMenu,
  type DocumentContextMenuAction,
} from '@/features/DocumentsFlow/DocumentsFlowRowPrototype';
import { InventorySheet } from '@/features/Inventory/components/InventorySheet';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  createAckCategory,
  deleteAckCategory,
  fetchAckCategories,
  updateAckCategory,
} from '@/redux/acknowledgment/acknowledgmentThunk';
import type { AckCategory } from '@/types/features/acknowledgment';

import { hasAckOfficeRole } from './constants';
import { AcknowledgmentNav } from './AcknowledgmentNav';

export default function AcknowledgmentCategories() {
  const dispatch = useAppDispatch();
  const confirmDialog = useConfirm();
  const { categories, categoriesLoading } = useAppSelector((state) => state.acknowledgment);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canManage = hasAckOfficeRole(userRoles);

  const [isOpen, setOpen] = useState(false);
  const [editing, setEditing] = useState<AckCategory | null>(null);
  const [name, setName] = useState('');
  const [sort, setSort] = useState('10');
  const [submitting, setSubmitting] = useState(false);
  const [contextMenu, setContextMenu] = useState<{
    category: AckCategory;
    position: { x: number; y: number };
  } | null>(null);

  useEffect(() => {
    if (canManage) void dispatch(fetchAckCategories());
  }, [canManage, dispatch]);

  useEffect(() => {
    if (isOpen) setContextMenu(null);
  }, [isOpen]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setSort(String((categories.at(-1)?.sort ?? 0) + 10));
    setOpen(true);
  };

  const openEdit = useCallback((category: AckCategory) => {
    setEditing(category);
    setName(category.name);
    setSort(String(category.sort));
    setOpen(true);
  }, []);

  const handleSubmit = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const sortValue = Number.parseInt(sort, 10);
    setSubmitting(true);
    try {
      if (editing) {
        await dispatch(updateAckCategory(editing.id, trimmed, Number.isFinite(sortValue) ? sortValue : undefined));
        toast.success('Категория обновлена');
      } else {
        await dispatch(createAckCategory(trimmed, Number.isFinite(sortValue) ? sortValue : undefined));
        toast.success('Категория добавлена');
      }
      setOpen(false);
    } catch {
      // apiFetch
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = useCallback(async (category: AckCategory) => {
    const ok = await confirmDialog({
      title: 'Удалить категорию?',
      message: `«${category.name}» можно удалить только если в ней нет документов.`,
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) return;
    try {
      await dispatch(deleteAckCategory(category.id));
      toast.success('Категория удалена');
    } catch {
      // apiFetch: ack_category_has_documents
    }
  }, [confirmDialog, dispatch]);

  const contextMenuActions = useMemo<DocumentContextMenuAction[]>(() => {
    if (!contextMenu) return [];
    const { category } = contextMenu;
    return [
      {
        id: 'edit-category',
        label: 'Изменить категорию',
        icon: Pencil,
        section: 'primary',
        onSelect: () => openEdit(category),
      },
      {
        id: 'delete-category',
        label: 'Удалить категорию',
        icon: TrashBin,
        variant: 'danger',
        section: 'danger',
        onSelect: () => void handleDelete(category),
      },
    ];
  }, [contextMenu, handleDelete, openEdit]);

  if (!canManage) {
    return <div className="p-4 text-sm text-danger">Категориями распоряжается делопроизводство.</div>;
  }

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-0 w-full min-w-0 flex-col overflow-hidden px-2 pt-3 pb-0 md:px-6">
      <Widget className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-4 overflow-hidden p-4">
        <AcknowledgmentNav className="shrink-0" />
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-0 flex-1">
            <Widget.Title>Категории</Widget.Title>
            <p className="text-muted text-xs">
              Поиска в разделе нет — категории это единственная навигация. Поле «порядок» задаёт
              очередь в списках.
            </p>
          </div>
          <Button className="shrink-0" variant="primary" size="sm" onPress={openCreate}>
            Добавить категорию
          </Button>
        </div>

        {categoriesLoading && categories.length === 0 ? (
          <div className="space-y-2" aria-hidden>
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-10 w-full rounded" />
            ))}
          </div>
        ) : null}

        {!categoriesLoading && categories.length === 0 ? (
          <EmptyState>
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                <Tag className="size-6" />
              </EmptyState.Media>
              <EmptyState.Title>Категорий пока нет</EmptyState.Title>
              <EmptyState.Description>
                Заведите «Приказы», «Инструкции» или другие разделы — без категории документ не создать.
              </EmptyState.Description>
            </EmptyState.Header>
            <EmptyState.Content>
              <Button variant="primary" size="sm" onPress={openCreate}>
                Добавить категорию
              </Button>
            </EmptyState.Content>
          </EmptyState>
        ) : null}

        {categories.length > 0 ? (
          <Table variant="primary" className="min-h-0 flex-1">
            <Table.ScrollContainer className="overflow-x-auto">
              <Table.Content aria-label="Категории документов" className="w-full min-w-[480px]">
                <Table.Header className="[&_th]:bg-surface-secondary">
                  <Table.Column isRowHeader>Название</Table.Column>
                  <Table.Column className="w-[100px]">Порядок</Table.Column>
                  <Table.Column className="w-[120px]">Действия</Table.Column>
                </Table.Header>
                <Table.Body>
                  {categories.map((category) => (
                    <Table.Row
                      key={category.id}
                      id={String(category.id)}
                      onContextMenu={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        setContextMenu({
                          category,
                          position: { x: event.clientX, y: event.clientY },
                        });
                      }}
                    >
                      <Table.Cell className="font-medium">{category.name}</Table.Cell>
                      <Table.Cell className="tabular-nums">{category.sort}</Table.Cell>
                      <Table.Cell>
                        <div className="flex gap-1">
                          <ButtonIcon
                            label="Изменить категорию"
                            size="sm"
                            variant="ghost"
                            onPress={() => openEdit(category)}
                          >
                            <Pencil className="size-4" />
                          </ButtonIcon>
                          <ButtonIcon
                            label="Удалить категорию"
                            size="sm"
                            variant="ghost"
                            onPress={() => void handleDelete(category)}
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
        isOpen={isOpen}
        title={editing ? 'Изменение категории' : 'Новая категория'}
        hint="Порядок — число: чем меньше, тем выше в списке."
        canSubmit={name.trim() !== ''}
        isSubmitting={submitting}
        onOpenChange={setOpen}
        onSubmit={() => void handleSubmit()}
      >
        <div className="flex flex-col gap-4">
          <TextField isRequired className="w-full">
            <Label>Название</Label>
            <Input
              fullWidth
              value={name}
              placeholder="Например: Приказы"
              onChange={(event) => setName(event.target.value)}
            />
          </TextField>
          <TextField className="w-full">
            <Label>Порядок</Label>
            <Input
              fullWidth
              type="number"
              value={sort}
              onChange={(event) => setSort(event.target.value)}
            />
          </TextField>
        </div>
      </InventorySheet>

      <DocumentRowContextMenu
        isOpen={contextMenu !== null}
        position={contextMenu?.position ?? null}
        title={contextMenu ? `Категория: ${contextMenu.category.name}` : undefined}
        actions={contextMenuActions}
        onClose={() => setContextMenu(null)}
      />
    </div>
  );
}
