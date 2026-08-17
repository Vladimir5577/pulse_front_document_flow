'use client';

import { ArrowLeft, ChevronDown, ChevronUp, Camera, Pencil, Plus, TrashBin, Xmark } from '@gravity-ui/icons';
import { Button, Input, Spinner, Switch, Table, TextField } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';

import { useConfirm, usePrompt } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { apiFetch } from '@/lib/api';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  createPurchaseCategory,
  createPurchaseCategoryItem,
  deletePurchaseCategory,
  deletePurchaseCategoryImage,
  deletePurchaseCategoryItem,
  deletePurchaseCategoryItemImage,
  fetchPurchaseCategories,
  renamePurchaseCategory,
  renamePurchaseCategoryItem,
  setPurchaseCategoryActive,
  setPurchaseCategoryItemActive,
  setPurchaseCategoryResponsible,
  uploadPurchaseCategoryImage,
  uploadPurchaseCategoryItemImage,
} from '@/redux/purchases/purchaseCategoriesThunk';

import { PURCHASE_CATEGORIES_MANAGE_ROLES, PURCHASE_NAV_LINK_CLASS } from '../constants';

interface UserSearchResult {
  id: number;
  fullName: string;
  profession: string | null;
}

/** Справочник категорий закупок с номенклатурой. Ведёт отдел закупок. */
export default function PurchaseCategories() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();
  const { categories, categoriesLoading, categoriesError } = useAppSelector((state) => state.purchases);
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canManage = PURCHASE_CATEGORIES_MANAGE_ROLES.some((role) => userRoles.includes(role));

  const [expandedId, setExpandedId] = useState<number | null>(null);
  /* Поиск сотрудника для назначения ответственным — в раскрытой категории. */
  const [responsibleQuery, setResponsibleQuery] = useState('');
  const [responsibleResults, setResponsibleResults] = useState<UserSearchResult[]>([]);
  const [responsibleSearching, setResponsibleSearching] = useState(false);

  const toggleExpanded = useCallback((categoryId: number) => {
    setExpandedId((prev) => (prev === categoryId ? null : categoryId));
    setResponsibleQuery('');
    setResponsibleResults([]);
  }, []);

  const handleSearchResponsible = useCallback(async () => {
    const query = responsibleQuery.trim();
    if (query.length < 2) {
      setResponsibleResults([]);
      return;
    }
    setResponsibleSearching(true);
    try {
      const data = await apiFetch<{ users: UserSearchResult[] }>(
        `/spa/api/documents-flow/users/search?query=${encodeURIComponent(query)}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
      setResponsibleResults(data.users);
    } catch {
      // apiFetch показывает toast
    } finally {
      setResponsibleSearching(false);
    }
  }, [accessToken, responsibleQuery]);

  const handleAssignResponsible = useCallback(async (categoryId: number, userId: number | null) => {
    try {
      await dispatch(setPurchaseCategoryResponsible(categoryId, userId));
      setResponsibleQuery('');
      setResponsibleResults([]);
      toast.success(userId !== null ? 'Ответственный назначен' : 'Ответственный снят');
    } catch {
      // apiFetch показывает toast
    }
  }, [dispatch]);

  useEffect(() => {
    void dispatch(fetchPurchaseCategories());
  }, [dispatch]);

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
      message: 'Вместе с категорией удалится номенклатура. Если на неё ссылаются заявки — удаление не пройдёт, выключите тумблером.',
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

  /**
   * Одно скрытое поле файла на всю страницу: у категорий и позиций их были бы
   * десятки, а нужно ровно одно — то, по которому только что кликнули.
   */
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingTargetRef = useRef<{ categoryId: number; itemId: number | null } | null>(null);

  const handlePickImage = useCallback((categoryId: number, itemId: number | null) => {
    pendingTargetRef.current = { categoryId, itemId };
    fileInputRef.current?.click();
  }, []);

  const handleFileChosen = useCallback(async (file: File | undefined) => {
    const target = pendingTargetRef.current;
    pendingTargetRef.current = null;
    if (!file || !target) {
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error('Картинка больше 8 МБ');
      return;
    }

    try {
      await dispatch(target.itemId === null
        ? uploadPurchaseCategoryImage(target.categoryId, file)
        : uploadPurchaseCategoryItemImage(target.categoryId, target.itemId, file));
      toast.success('Картинка загружена');
    } catch {
      // apiFetch показывает toast
    }
  }, [dispatch]);

  const handleDeleteImage = useCallback(async (categoryId: number, itemId: number | null) => {
    const ok = await confirmDialog({
      title: 'Удалить картинку?',
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) {
      return;
    }

    try {
      await dispatch(itemId === null
        ? deletePurchaseCategoryImage(categoryId)
        : deletePurchaseCategoryItemImage(categoryId, itemId));
    } catch {
      // apiFetch показывает toast
    }
  }, [confirmDialog, dispatch]);

  const handleToggleActive = useCallback(async (categoryId: number, itemId: number | null, active: boolean) => {
    try {
      await dispatch(itemId === null
        ? setPurchaseCategoryActive(categoryId, active)
        : setPurchaseCategoryItemActive(categoryId, itemId, active));
    } catch {
      // apiFetch показывает toast
    }
  }, [dispatch]);

  return (
    <div className="flex w-full min-w-0 flex-col px-2 pt-3 pb-0 md:px-6">
      <Button
        size="sm"
        variant="ghost"
        className={`mb-3 w-fit shrink-0 ${PURCHASE_NAV_LINK_CLASS}`}
        onPress={() => router.push('/purchases')}
      >
        <ArrowLeft className="size-4" />
        <span>Закупки</span>
      </Button>

      <Widget className="w-full">
        <Widget.Header className="flex h-auto flex-row items-center justify-between py-3">
          <Widget.Title>Категории закупок</Widget.Title>
          {canManage ? (
            <Button variant="primary" size="sm" onPress={() => void handleCreateCategory()}>
              <Plus className="size-4" /> Добавить категорию
            </Button>
          ) : null}
        </Widget.Header>

        <Widget.Content className="space-y-4">
          <Widget.Description>
            Категории и номенклатура позиций: менеджеры выбирают их при создании заявки на закупку.
          </Widget.Description>

          {categoriesError ? (
            <div className="text-danger text-sm" role="alert">{categoriesError}</div>
          ) : null}

          {categoriesLoading && categories.length === 0 ? (
            <div className="flex justify-center py-16">
              <Spinner size="lg" color="accent" />
            </div>
          ) : null}

          {!categoriesLoading && categories.length === 0 ? (
            <EmptyState>
              <EmptyState.Header>
                <EmptyState.Title>Категорий пока нет</EmptyState.Title>
                <EmptyState.Description>
                  {canManage
                    ? 'Добавьте первую категорию, например «Канцелярия» или «Оргтехника».'
                    : 'Категории заводит отдел закупок.'}
                </EmptyState.Description>
              </EmptyState.Header>
            </EmptyState>
          ) : null}

          {categories.length > 0 ? (
            <Table>
              <Table.ScrollContainer>
                <Table.Content aria-label="Категории закупок">
                  <Table.Header>
                    <Table.Column isRowHeader>Название</Table.Column>
                    <Table.Column>Ответственный</Table.Column>
                    <Table.Column>Позиций</Table.Column>
                    <Table.Column className="w-24">В обороте</Table.Column>
                    <Table.Column className="w-52 text-right">Действия</Table.Column>
                  </Table.Header>
                  <Table.Body>
                    {categories.map((category) => (
                      <Fragment key={category.id}>
                        <Table.Row
                          id={String(category.id)}
                          className="cursor-pointer"
                          onAction={() => toggleExpanded(category.id)}
                        >
                          <Table.Cell className="font-medium">
                            <span className="flex items-center gap-2">
                              {expandedId === category.id
                                ? <ChevronUp className="size-3.5" />
                                : <ChevronDown className="size-3.5" />}
                              {category.imageUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={category.imageUrl}
                                  alt=""
                                  className="size-8 shrink-0 rounded object-cover"
                                />
                              ) : (
                                <span className="bg-default-100 text-muted flex size-8 shrink-0 items-center justify-center rounded">
                                  <Camera className="size-4" />
                                </span>
                              )}
                              <span className={category.isActive ? '' : 'text-muted'}>{category.name}</span>
                            </span>
                          </Table.Cell>
                          <Table.Cell className="text-muted text-sm">{category.responsible?.name ?? '—'}</Table.Cell>
                          <Table.Cell className="text-muted text-sm">{category.items.length}</Table.Cell>
                          <Table.Cell>
                            {/* Клик по тумблеру не должен раскрывать строку */}
                            <span
                              className="inline-flex"
                              onClick={(event) => event.stopPropagation()}
                              onPointerDown={(event) => event.stopPropagation()}
                            >
                              <Switch
                                aria-label={category.isActive ? 'Вывести категорию из оборота' : 'Вернуть категорию в оборот'}
                                isSelected={category.isActive}
                                isDisabled={!canManage}
                                onChange={(next) => void handleToggleActive(category.id, null, next)}
                              >
                                <Switch.Content>
                                  <Switch.Control><Switch.Thumb /></Switch.Control>
                                </Switch.Content>
                              </Switch>
                            </span>
                          </Table.Cell>
                          <Table.Cell>
                            {canManage ? (
                            <span className="flex justify-end gap-1">
                              <Button
                                isIconOnly
                                aria-label={category.imageUrl ? 'Заменить картинку' : 'Загрузить картинку'}
                                size="sm"
                                variant="ghost"
                                onPress={() => handlePickImage(category.id, null)}
                              >
                                <Camera className="size-4" />
                              </Button>
                              {category.imageUrl ? (
                                <Button
                                  isIconOnly
                                  aria-label="Удалить картинку категории"
                                  size="sm"
                                  variant="ghost"
                                  className="text-danger"
                                  onPress={() => void handleDeleteImage(category.id, null)}
                                >
                                  <Xmark className="size-4" />
                                </Button>
                              ) : null}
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
                            ) : null}
                          </Table.Cell>
                        </Table.Row>
                        {expandedId === category.id ? (
                          <Table.Row id={`${category.id}-items`}>
                            <Table.Cell colSpan={5} className="bg-default-50">
                              <div className="space-y-2 py-1 pl-6">
                                {/* Ответственный — справочное поле, на маршрут пока не влияет */}
                                <div className="space-y-2 border-b pb-3">
                                  <div className="flex flex-wrap items-center gap-2 text-sm">
                                    <span className="text-muted">Ответственный за категорию:</span>
                                    <span className="font-medium">{category.responsible?.name ?? 'не назначен'}</span>
                                    {canManage && category.responsible ? (
                                      <Button
                                        isIconOnly
                                        aria-label="Снять ответственного"
                                        size="sm"
                                        variant="ghost"
                                        className="text-danger"
                                        onPress={() => void handleAssignResponsible(category.id, null)}
                                      >
                                        <Xmark className="size-3.5" />
                                      </Button>
                                    ) : null}
                                  </div>
                                  {canManage ? (
                                  <>
                                  <div className="flex max-w-md gap-2">
                                    <TextField
                                      aria-label="Поиск сотрудника для назначения ответственным"
                                      className="flex-1"
                                    >
                                      <Input
                                        value={responsibleQuery}
                                        onChange={(event) => setResponsibleQuery(event.target.value)}
                                        onKeyDown={(event) => {
                                          if (event.key === 'Enter') {
                                            void handleSearchResponsible();
                                          }
                                        }}
                                        placeholder="Назначить: фамилия или имя сотрудника"
                                      />
                                    </TextField>
                                    <Button size="sm" variant="secondary" isPending={responsibleSearching}
                                      onPress={() => void handleSearchResponsible()}>
                                      Найти
                                    </Button>
                                  </div>
                                  {responsibleResults.length > 0 ? (
                                    <ul className="max-w-md space-y-1">
                                      {responsibleResults
                                        .filter((user) => user.id !== category.responsible?.id)
                                        .map((user) => (
                                          <li key={user.id}>
                                            <button
                                              type="button"
                                              className="hover:bg-default-100 flex w-full items-center gap-2 rounded px-2 py-1 text-left text-sm"
                                              onClick={() => void handleAssignResponsible(category.id, user.id)}
                                            >
                                              <Plus className="size-3.5" />
                                              <span>{user.fullName}</span>
                                              {user.profession ? (
                                                <span className="text-muted text-xs">{user.profession}</span>
                                              ) : null}
                                            </button>
                                          </li>
                                        ))}
                                    </ul>
                                  ) : null}
                                  </>
                                  ) : null}
                                  <p className="text-muted text-xs">
                                    Справочное поле: на маршрут заявки пока не влияет.
                                  </p>
                                </div>

                                {category.items.length === 0 ? (
                                  <div className="text-muted text-sm">Номенклатура не заполнена.</div>
                                ) : (
                                  <ul className="space-y-1">
                                    {category.items.map((item) => (
                                      <li key={item.id} className="flex items-center gap-2 text-sm">
                                        {item.imageUrl ? (
                                          // eslint-disable-next-line @next/next/no-img-element
                                          <img
                                            src={item.imageUrl}
                                            alt=""
                                            className="size-7 shrink-0 rounded object-cover"
                                          />
                                        ) : (
                                          <span className="bg-default-100 text-muted flex size-7 shrink-0 items-center justify-center rounded">
                                            <Camera className="size-3.5" />
                                          </span>
                                        )}
                                        <span className={`flex-1 ${item.available ? '' : 'text-muted'}`}>
                                          {item.name}
                                          {item.isActive && !item.available ? (
                                            <span className="text-muted ml-2 text-xs">(скрыта вместе с категорией)</span>
                                          ) : null}
                                        </span>
                                        <Switch
                                          aria-label={item.isActive ? 'Вывести позицию из оборота' : 'Вернуть позицию в оборот'}
                                          isSelected={item.isActive}
                                          isDisabled={!canManage}
                                          onChange={(next) => void handleToggleActive(category.id, item.id, next)}
                                        >
                                          <Switch.Content>
                                            <Switch.Control><Switch.Thumb /></Switch.Control>
                                          </Switch.Content>
                                        </Switch>
                                        {canManage ? (
                                        <>
                                        <Button
                                          isIconOnly
                                          aria-label={item.imageUrl ? 'Заменить картинку позиции' : 'Загрузить картинку позиции'}
                                          size="sm"
                                          variant="ghost"
                                          onPress={() => handlePickImage(category.id, item.id)}
                                        >
                                          <Camera className="size-3.5" />
                                        </Button>
                                        {item.imageUrl ? (
                                          <Button
                                            isIconOnly
                                            aria-label="Удалить картинку позиции"
                                            size="sm"
                                            variant="ghost"
                                            className="text-danger"
                                            onPress={() => void handleDeleteImage(category.id, item.id)}
                                          >
                                            <Xmark className="size-3.5" />
                                          </Button>
                                        ) : null}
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
                                        </>
                                        ) : null}
                                      </li>
                                    ))}
                                  </ul>
                                )}
                                {canManage ? (
                                <Button size="sm" variant="secondary" onPress={() => void handleCreateItem(category.id)}>
                                  <Plus className="size-3.5" /> Добавить позицию
                                </Button>
                                ) : null}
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

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp"
        className="hidden"
        onChange={(event) => {
          void handleFileChosen(event.target.files?.[0]);
          // Сброс: иначе повторный выбор того же файла не даст события
          event.target.value = '';
        }}
      />
    </div>
  );
}
