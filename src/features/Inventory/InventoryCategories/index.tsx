'use client';

import { CirclePlus, Pencil, Tag, TrashBin } from '@gravity-ui/icons';
import { Button, Chip, Input, Label, Skeleton, Switch, Table, TextField } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  deleteInventoryCategory,
  fetchInventoryCategories,
  saveInventoryCategory,
} from '@/redux/inventory/inventoryThunk';
import type { InventoryCategory } from '@/types/features/inventory';

import { InventoryNav } from '../components/InventoryNav';
import { InventoryCategorySelect } from '../components/InventoryCategorySelect';
import { InventorySheet } from '../components/InventorySheet';
import { INVENTORY_ADMIN_ROLES } from '../constants';

/** Значение селекта родителя «верхний уровень». */
const ROOT_PARENT = 'root';

/** Столько уровней пускает бэкенд (CategoryTree::MAX_DEPTH). */
const MAX_CATEGORY_DEPTH = 5;

/**
 * Ветка категории: она сама и всё, что под ней. Сервер отдаёт список в порядке
 * дерева, поэтому ветка — это сама категория и идущие за ней строки глубже её уровня.
 */
function branchIds(categories: InventoryCategory[], categoryId: number): Set<number> {
  const start = categories.findIndex((category) => category.id === categoryId);
  const ids = new Set<number>();
  if (start === -1) return ids;

  ids.add(categoryId);
  for (let index = start + 1; index < categories.length; index += 1) {
    if (categories[index].level <= categories[start].level) break;
    ids.add(categories[index].id);
  }

  return ids;
}

/**
 * Справочник категорий. Правит только главный администратор: категории общие
 * для всех организаций. Категории вложенные — «Оргтехника / ПК / Мини ПК».
 */
export default function InventoryCategories() {
  const dispatch = useAppDispatch();
  const { categories, categoriesLoading } = useAppSelector((state) => state.inventory);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canManage = INVENTORY_ADMIN_ROLES.some((role) => userRoles.includes(role));
  const confirmDialog = useConfirm();

  const [isDialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryCategory | null>(null);
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState(ROOT_PARENT);
  const [isActive, setIsActive] = useState(true);
  const [isSubmitting, setSubmitting] = useState(false);

  useEffect(() => {
    void dispatch(fetchInventoryCategories());
  }, [dispatch]);

  const openCreate = useCallback((parent: InventoryCategory | null = null) => {
    setEditing(null);
    setName('');
    setParentId(parent ? String(parent.id) : ROOT_PARENT);
    setIsActive(true);
    setDialogOpen(true);
  }, []);

  const openEdit = useCallback((category: InventoryCategory) => {
    setEditing(category);
    setName(category.name);
    setParentId(category.parentId !== null ? String(category.parentId) : ROOT_PARENT);
    setIsActive(category.isActive);
    setDialogOpen(true);
  }, []);

  // Родителем нельзя выбрать саму категорию и её ветку — сервер ответит
  // inventory_category_parent_invalid. Последний уровень тоже не годится: под ним
  // места нет. Глубину переносимой ветки целиком проверяет сервер.
  const parentChoices = useMemo(() => {
    const excluded = editing ? branchIds(categories, editing.id) : new Set<number>();

    return categories.filter(
      (category) => !excluded.has(category.id) && category.level < MAX_CATEGORY_DEPTH,
    );
  }, [categories, editing]);

  const handleSubmit = useCallback(async () => {
    const trimmed = name.trim();
    if (!trimmed) return;

    setSubmitting(true);
    try {
      const parent = parentId === ROOT_PARENT ? null : Number(parentId);
      await dispatch(
        saveInventoryCategory(
          editing?.id ?? null,
          editing ? { name: trimmed, parentId: parent, isActive } : { name: trimmed, parentId: parent },
        ),
      );
      toast.success(editing ? 'Категория обновлена' : 'Категория добавлена');
      setDialogOpen(false);
    } catch {
      // apiFetch уже показал тост с причиной отказа
    } finally {
      setSubmitting(false);
    }
  }, [dispatch, editing, isActive, name, parentId]);

  const handleDelete = useCallback(
    async (category: InventoryCategory) => {
      const ok = await confirmDialog({
        title: 'Удалить категорию?',
        message: `«${category.path}» исчезнет из справочника. Удалить получится только `
          + 'пустую: если в категории есть подкатегории, имущество или назначен ответственный, '
          + 'сервер откажет. Чтобы просто убрать её из выбора, выключите «Активна».',
        confirmLabel: 'Удалить',
        danger: true,
      });
      if (!ok) return;

      try {
        await dispatch(deleteInventoryCategory(category.id));
        toast.success('Категория удалена');
      } catch {
        // apiFetch уже показал тост: скорее всего в категории есть имущество
      }
    },
    [confirmDialog, dispatch],
  );

  if (!canManage) {
    return (
      <div className="p-4 text-sm text-danger">
        Справочником категорий распоряжается главный администратор.
      </div>
    );
  }

  return (
    <div className="flex w-full min-w-0 flex-col px-2 pt-3 pb-0 md:px-6">
      <InventoryNav />
      <Widget className="flex w-full min-w-0 flex-col gap-4 p-4">
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <div className="min-w-0 flex-1">
            <Widget.Title>Категории имущества</Widget.Title>
            <p className="text-muted text-xs">
              Архивная категория не предлагается при заведении новых позиций, но остаётся
              у существующих; в архив уходит вся её ветка. Удалить можно только пустую.
            </p>
          </div>
          <Button className="shrink-0" variant="primary" size="sm" onPress={() => openCreate()}>
            Добавить категорию
          </Button>
        </div>

        {categoriesLoading && categories.length === 0 ? (
          <div className="space-y-1 px-2 py-3" aria-hidden>
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="flex items-center gap-4 py-2.5">
                <Skeleton className="h-4 w-48 max-w-full flex-1 rounded-sm" />
                <Skeleton className="h-6 w-24 rounded-full" />
              </div>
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
                Заведите первые категории — например, «Оргтехника», «Мебель», «Инструмент».
                Пока справочник пуст, позиции заводятся без категории.
              </EmptyState.Description>
            </EmptyState.Header>
            <EmptyState.Content>
              <Button variant="primary" size="sm" onPress={() => openCreate()}>
                Добавить категорию
              </Button>
            </EmptyState.Content>
          </EmptyState>
        ) : null}

        {categories.length > 0 ? (
          <Table variant="primary">
            <Table.ScrollContainer className="overflow-x-auto">
              <Table.Content aria-label="Категории имущества" className="w-full min-w-[520px]">
                <Table.Header className="[&_th]:bg-surface-secondary">
                  <Table.Column isRowHeader>Название</Table.Column>
                  <Table.Column className="w-[140px]">Состояние</Table.Column>
                  <Table.Column className="w-[150px]">Действия</Table.Column>
                </Table.Header>
                <Table.Body>
                  {categories.map((category) => (
                    <Table.Row key={category.id} id={String(category.id)}>
                      <Table.Cell
                        className={category.level === 1 ? 'font-medium' : undefined}
                        style={{ paddingInlineStart: `${category.level * 1.25 - 0.5}rem` }}
                      >
                        {category.level > 1 ? <span className="text-muted me-1.5">└</span> : null}
                        {category.name}
                      </Table.Cell>
                      <Table.Cell>
                        <Chip
                          size="sm"
                          color={category.available ? 'success' : 'default'}
                          variant="soft"
                        >
                          <Chip.Label>
                            {category.available
                              ? 'Активна'
                              : category.isActive
                                ? 'Архив выше'
                                : 'В архиве'}
                          </Chip.Label>
                        </Chip>
                      </Table.Cell>
                      <Table.Cell>
                        <div className="flex gap-1">
                          {category.level < MAX_CATEGORY_DEPTH ? (
                            <ButtonIcon
                              label="Добавить подкатегорию"
                              size="sm"
                              variant="ghost"
                              onPress={() => openCreate(category)}
                            >
                              <CirclePlus className="size-4" />
                            </ButtonIcon>
                          ) : null}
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
        isOpen={isDialogOpen}
        title={editing ? 'Изменение категории' : 'Новая категория'}
        hint="Архивная категория не предлагается при заведении новых позиций, но остаётся у существующих. В архив уходит вся её ветка."
        canSubmit={name.trim() !== ''}
        isSubmitting={isSubmitting}
        onOpenChange={setDialogOpen}
        onSubmit={() => void handleSubmit()}
      >
        <div className="flex flex-col gap-4">
          <TextField isRequired className="w-full">
            <Label>Название</Label>
            <Input
              fullWidth
              value={name}
              placeholder="Например: Оргтехника"
              onChange={(event) => setName(event.target.value)}
            />
          </TextField>

          <InventoryCategorySelect
            label="Входит в"
            value={parentId}
            options={[{ value: ROOT_PARENT, label: 'Верхний уровень' }]}
            categories={parentChoices}
            onChange={setParentId}
          />

          {editing ? (
            <Switch isSelected={isActive} onChange={setIsActive}>
              <Switch.Content>
                <Switch.Control>
                  <Switch.Thumb />
                </Switch.Control>
                Активна
              </Switch.Content>
            </Switch>
          ) : null}
        </div>
      </InventorySheet>
    </div>
  );
}
