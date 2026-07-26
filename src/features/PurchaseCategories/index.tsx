'use client';

import { ChevronDown, ChevronUp, Pencil, Plus, TrashBin } from '@gravity-ui/icons';
import { Button, Spinner, Table } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { Fragment, useCallback, useEffect, useState } from 'react';

import { useConfirm, usePrompt } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  createPurchaseCategory,
  createPurchaseCategoryItem,
  deletePurchaseCategory,
  deletePurchaseCategoryItem,
  fetchPurchaseCategories,
  renamePurchaseCategory,
  renamePurchaseCategoryItem,
} from '@/redux/purchaseCategories/purchaseCategoriesThunk';

/** Справочник категорий закупок с номенклатурой. Ведёт отдел закупок. */
export default function PurchaseCategories() {
  const dispatch = useAppDispatch();
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();
  const { items, loading, error } = useAppSelector((state) => state.purchaseCategories);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canManage = userRoles.includes('ROLE_PURCHASE_DEPARTMENT') || userRoles.includes('ROLE_ADMIN');

  const [expandedId, setExpandedId] = useState<number | null>(null);

  useEffect(() => {
    if (canManage) {
      void dispatch(fetchPurchaseCategories());
    }
  }, [canManage, dispatch]);

  const handleCreateCategory = useCallback(async () => {
    const name = await promptDialog({
      title: 'Новая категория',
      label: 'Название',
      placeholder: 'Например: Канцелярия',
      confirmLabel: 'Создать',
      required: true,
    });
    if (!name) {
      return;
    }
    try {
      await dispatch(createPurchaseCategory(name.trim()));
      toast.success('Категория создана');
    } catch {
      // apiFetch показывает toast
    }
  }, [dispatch, promptDialog]);

  const handleRenameCategory = useCallback(async (categoryId: number, currentName: string) => {
    const name = await promptDialog({
      title: 'Переименовать категорию',
      label: 'Название',
      defaultValue: currentName,
      confirmLabel: 'Сохранить',
      required: true,
    });
    if (!name || name.trim() === currentName) {
      return;
    }
    try {
      await dispatch(renamePurchaseCategory(categoryId, name.trim()));
      toast.success('Категория переименована');
    } catch {
      // apiFetch показывает toast
    }
  }, [dispatch, promptDialog]);

  const handleDeleteCategory = useCallback(async (categoryId: number, name: string) => {
    const ok = await confirmDialog({
      title: `Удалить категорию «${name}»?`,
      message: 'Удаление возможно, только если на категорию не ссылаются заявки.',
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) {
      return;
    }
    try {
      await dispatch(deletePurchaseCategory(categoryId));
      toast.success('Категория удалена');
    } catch {
      // apiFetch показывает toast (категория используется — 409)
    }
  }, [confirmDialog, dispatch]);

  const handleCreateItem = useCallback(async (categoryId: number) => {
    const name = await promptDialog({
      title: 'Новая позиция номенклатуры',
      label: 'Название',
      placeholder: 'Например: Бумага А4',
      confirmLabel: 'Добавить',
      required: true,
    });
    if (!name) {
      return;
    }
    try {
      await dispatch(createPurchaseCategoryItem(categoryId, name.trim()));
      toast.success('Позиция добавлена');
    } catch {
      // apiFetch показывает toast
    }
  }, [dispatch, promptDialog]);

  const handleRenameItem = useCallback(async (categoryId: number, itemId: number, currentName: string) => {
    const name = await promptDialog({
      title: 'Переименовать позицию',
      label: 'Название',
      defaultValue: currentName,
      confirmLabel: 'Сохранить',
      required: true,
    });
    if (!name || name.trim() === currentName) {
      return;
    }
    try {
      await dispatch(renamePurchaseCategoryItem(categoryId, itemId, name.trim()));
      toast.success('Позиция переименована');
    } catch {
      // apiFetch показывает toast
    }
  }, [dispatch, promptDialog]);

  const handleDeleteItem = useCallback(async (categoryId: number, itemId: number, name: string) => {
    const ok = await confirmDialog({
      title: `Удалить позицию «${name}»?`,
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) {
      return;
    }
    try {
      await dispatch(deletePurchaseCategoryItem(categoryId, itemId));
      toast.success('Позиция удалена');
    } catch {
      // apiFetch показывает toast
    }
  }, [confirmDialog, dispatch]);

  if (!canManage) {
    return (
      <div className="p-4 text-sm text-danger">
        Недостаточно прав для управления категориями закупок.
      </div>
    );
  }

  return (
    <div className="p-2 md:p-6">
      <Widget className="w-full">
        <Widget.Header className="flex h-auto flex-row items-center justify-between py-3">
          <Widget.Title>Категории закупок</Widget.Title>
          <Button variant="primary" size="sm" onPress={() => void handleCreateCategory()}>
            <Plus className="size-4" /> Добавить категорию
          </Button>
        </Widget.Header>

        <Widget.Content className="space-y-4">
          <Widget.Description>
            Категории и номенклатура позиций: менеджеры выбирают их при создании заявки на закупку.
          </Widget.Description>

          {error ? (
            <div className="text-danger text-sm" role="alert">{error}</div>
          ) : null}

          {loading && items.length === 0 ? (
            <div className="flex justify-center py-16">
              <Spinner size="lg" color="accent" />
            </div>
          ) : null}

          {!loading && items.length === 0 ? (
            <EmptyState>
              <EmptyState.Header>
                <EmptyState.Title>Категорий пока нет</EmptyState.Title>
                <EmptyState.Description>
                  Добавьте первую категорию, например «Канцелярия» или «Оргтехника».
                </EmptyState.Description>
              </EmptyState.Header>
            </EmptyState>
          ) : null}

          {items.length > 0 ? (
            <Table>
              <Table.ScrollContainer>
                <Table.Content aria-label="Категории закупок">
                  <Table.Header>
                    <Table.Column isRowHeader>Название</Table.Column>
                    <Table.Column>Позиций</Table.Column>
                    <Table.Column className="w-40 text-right">Действия</Table.Column>
                  </Table.Header>
                  <Table.Body>
                    {items.map((category) => (
                      <Fragment key={category.id}>
                        <Table.Row
                          id={String(category.id)}
                          className="cursor-pointer"
                          onAction={() => setExpandedId((prev) => (prev === category.id ? null : category.id))}
                        >
                          <Table.Cell className="font-medium">
                            <span className="flex items-center gap-2">
                              {expandedId === category.id
                                ? <ChevronUp className="size-3.5" />
                                : <ChevronDown className="size-3.5" />}
                              {category.name}
                            </span>
                          </Table.Cell>
                          <Table.Cell className="text-muted text-sm">{category.items.length}</Table.Cell>
                          <Table.Cell>
                            <span className="flex justify-end gap-1">
                              <Button
                                isIconOnly
                                aria-label="Переименовать категорию"
                                size="sm"
                                variant="ghost"
                                onPress={() => void handleRenameCategory(category.id, category.name)}
                              >
                                <Pencil className="size-4" />
                              </Button>
                              <Button
                                isIconOnly
                                aria-label="Удалить категорию"
                                size="sm"
                                variant="ghost"
                                className="text-danger"
                                onPress={() => void handleDeleteCategory(category.id, category.name)}
                              >
                                <TrashBin className="size-4" />
                              </Button>
                            </span>
                          </Table.Cell>
                        </Table.Row>
                        {expandedId === category.id ? (
                          <Table.Row id={`${category.id}-items`}>
                            <Table.Cell colSpan={3} className="bg-default-50">
                              <div className="space-y-2 py-1 pl-6">
                                {category.items.length === 0 ? (
                                  <div className="text-muted text-sm">Номенклатура не заполнена.</div>
                                ) : (
                                  <ul className="space-y-1">
                                    {category.items.map((item) => (
                                      <li key={item.id} className="flex items-center gap-2 text-sm">
                                        <span className="flex-1">{item.name}</span>
                                        <Button
                                          isIconOnly
                                          aria-label="Переименовать позицию"
                                          size="sm"
                                          variant="ghost"
                                          onPress={() => void handleRenameItem(category.id, item.id, item.name)}
                                        >
                                          <Pencil className="size-3.5" />
                                        </Button>
                                        <Button
                                          isIconOnly
                                          aria-label="Удалить позицию"
                                          size="sm"
                                          variant="ghost"
                                          className="text-danger"
                                          onPress={() => void handleDeleteItem(category.id, item.id, item.name)}
                                        >
                                          <TrashBin className="size-3.5" />
                                        </Button>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                                <Button size="sm" variant="secondary" onPress={() => void handleCreateItem(category.id)}>
                                  <Plus className="size-3.5" /> Добавить позицию
                                </Button>
                              </div>
                            </Table.Cell>
                          </Table.Row>
                        ) : null}
                      </Fragment>
                    ))}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>
          ) : null}
        </Widget.Content>
      </Widget>
    </div>
  );
}
