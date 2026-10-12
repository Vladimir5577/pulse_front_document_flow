'use client';

import {
  ArrowLeft,
  BroomMotion,
  Camera,
  ChevronDown,
  ListCheck,
  Minus,
  Plus,
  TrashBin,
} from '@gravity-ui/icons';
import {
  Button,
  Card,
  Checkbox,
  Chip,
  NumberField,
  SearchField,
  Spinner,
  Table,
  Tooltip,
} from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { Resizable } from '@heroui-pro/react/resizable';
import { useRouter } from 'next/navigation';
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { toast } from '@/components/Toast';
import '@/features/DocumentsFlow/documentsFlowResizable.css';
import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchPurchaseCategories } from '@/redux/purchases/purchaseCategoriesThunk';
import {
  createPurchase,
  fetchPurchaseRoutePreview,
  transitionPurchase,
  updatePurchase,
} from '@/redux/purchases/purchasesThunk';
import type {
  PurchaseCategory,
  PurchaseCategoryItem,
} from '@/types/features/purchases';

import { PurchaseDetailPanelToggle } from '../components/PurchaseDetailPanelToggle';

interface CartLine {
  itemId: number;
  quantity: number;
}

const CART_MIN_SIZE = 28;
const CART_DEFAULT_SIZE = 34;
const CART_MAX_SIZE = 42;
const CART_LIST_DEFAULT_SIZE = 100 - CART_DEFAULT_SIZE;
const SHELL =
  'flex h-[calc(100dvh-4rem)] min-h-0 min-w-0 flex-col overflow-hidden';
const ART_MOTION =
  'h-full w-full object-cover transition-transform duration-500 ease-out motion-reduce:transition-none group-hover/art:scale-[1.06]';
/** Карточка киоска max-w-72 (288px); API кладёт в imageUrl rs:fit:96:96. */
const KIOSK_ART_FIT = 'rs:fit:256:256';

/** Витрина: пишущее → скрепление/клей → папки → бумага → прочее. */
function catalogItemRank(name: string): number {
  const n = name.toLowerCase();
  const has = (keys: string) => new RegExp(`(?:^|[^а-яё])(?:${keys})`, 'i').test(n);
  if (has('бумага')) return -1;
  if (has('степлер|скобы|скрепк|зажим|клей|скотч')) return 1;
  if (has('ручка|карандаш|текстовыделитель|ластик|корректор|линейка')) return 0;
  if (has('папка|скоросшиватель|файл|лоток')) return 2;
  if (has('блок для записей|закладк|стикер')) return 3;
  if (has('ножниц|калькулятор|органайзер')) return 4;
  return 5;
}

function findCatalogItem(
  categories: PurchaseCategory[],
  itemId: number,
): PurchaseCategoryItem | undefined {
  for (const category of categories) {
    const item = category.items.find((entry) => entry.id === itemId);
    if (item) {
      return item;
    }
  }
  return undefined;
}

function findCatalogCategory(
  categories: PurchaseCategory[],
  itemId: number,
): PurchaseCategory | undefined {
  return categories.find((category) =>
    category.items.some((entry) => entry.id === itemId),
  );
}

function buildGroupedCart(
  cart: CartLine[],
  categories: PurchaseCategory[],
): { category: PurchaseCategory; lines: CartLine[] }[] {
  const categoryOrder: number[] = [];
  const byCategory = new Map<number, CartLine[]>();

  for (const line of cart) {
    const category = findCatalogCategory(categories, line.itemId);
    if (!category) {
      continue;
    }
    if (!byCategory.has(category.id)) {
      categoryOrder.push(category.id);
      byCategory.set(category.id, []);
    }
    byCategory.get(category.id)!.push(line);
  }

  return categoryOrder.flatMap((categoryId) => {
    const category = categories.find((entry) => entry.id === categoryId);
    const lines = byCategory.get(categoryId);
    return category && lines ? [{ category, lines }] : [];
  });
}

function buildTitle(lines: CartLine[], categories: PurchaseCategory[]): string {
  const items = lines
    .map((line) => findCatalogItem(categories, line.itemId))
    .filter((item): item is PurchaseCategoryItem => Boolean(item));
  const names = items.map((item) => item.name).slice(0, 3);
  const categoryIds = new Set(
    items.flatMap((item) => {
      const category = categories.find((entry) =>
        entry.items.some((catalogItem) => catalogItem.id === item.id),
      );
      return category ? [category.id] : [];
    }),
  );
  const prefix =
    categoryIds.size === 1
      ? (categories.find((category) => categoryIds.has(category.id))?.name ??
        'Заявка')
      : 'Заявка';
  return names.length > 0 ? `${prefix}: ${names.join(', ')}` : prefix;
}

function QtyField({
  value,
  ariaLabel,
  onChange,
}: {
  value: number;
  ariaLabel: string;
  onChange: (next: number) => void;
}) {
  return (
    <NumberField
      aria-label={ariaLabel}
      minValue={0}
      maxValue={999}
      value={value}
      onChange={(next) => onChange(Number.isFinite(next) ? next : 0)}
    >
      <NumberField.Group className="w-full max-w-[132px]">
        <NumberField.DecrementButton />
        <NumberField.Input className="min-w-0 w-12 text-center" />
        <NumberField.IncrementButton />
      </NumberField.Group>
    </NumberField>
  );
}

function CatalogArt({ src }: { src: string | null }) {
  if (!src) {
    return (
      <span className="bg-default/40 text-muted flex h-full w-full items-center justify-center">
        <Camera className="size-8" />
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src.replace(/rs:fit:\d+:\d+/, KIOSK_ART_FIT)}
      alt=""
      className={ART_MOTION}
    />
  );
}

export function QuickPurchaseKiosk() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const saveLoading = useAppSelector((state) => state.purchases.saveLoading);
  const categories = useAppSelector((state) => state.purchases.categories);
  const categoriesLoaded = useAppSelector(
    (state) => state.purchases.categoriesLoaded,
  );
  const categoriesLoading = useAppSelector(
    (state) => state.purchases.categoriesLoading,
  );
  const categoriesError = useAppSelector(
    (state) => state.purchases.categoriesError,
  );

  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [collapsedCategoryIds, setCollapsedCategoryIds] = useState<number[]>(
    [],
  );
  const [confirmed, setConfirmed] = useState(false);
  const [routeStages, setRouteStages] = useState<string[] | null>(null);
  const [isCartOpen, setCartOpen] = useState(false);
  const [isLg, setIsLg] = useState(false);
  const [isReady, setReady] = useState(false);
  const [savedPurchase, setSavedPurchase] = useState<{ id: number; payload: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSaving = saveLoading || isSubmitting;

  const qtyById = useMemo(
    () => Object.fromEntries(cart.map((line) => [line.itemId, line.quantity])),
    [cart],
  );

  const setQty = useCallback((itemId: number, quantity: number) => {
    const next = Math.max(0, Math.floor(quantity));
    setCart((prev) => {
      const index = prev.findIndex((line) => line.itemId === itemId);
      if (next <= 0) {
        return index === -1
          ? prev
          : prev.filter((line) => line.itemId !== itemId);
      }
      if (index === -1) {
        return [...prev, { itemId, quantity: next }];
      }
      return prev.map((line, lineIndex) =>
        lineIndex === index ? { ...line, quantity: next } : line,
      );
    });
  }, []);

  const activeCategories = useMemo(
    () => categories.filter((category) => category.isActive),
    [categories],
  );

  const selectedCategory = useMemo(
    () =>
      activeCategories.find((category) => category.id === categoryId) ?? null,
    [activeCategories, categoryId],
  );

  const visibleProducts = useMemo(() => {
    if (!selectedCategory) {
      return [];
    }
    const q = query.trim().toLowerCase();
    return selectedCategory.items
      .filter((item) => {
        if (!item.available) {
          return false;
        }
        return !q || item.name.toLowerCase().includes(q);
      })
      .sort(
        (a, b) =>
          catalogItemRank(a.name) - catalogItemRank(b.name) ||
          a.name.localeCompare(b.name, 'ru'),
      );
  }, [query, selectedCategory]);

  const selectCategory = useCallback((next: number) => {
    setCategoryId(next);
    setQuery('');
  }, []);

  const toggleCategory = useCallback((id: number) => {
    setCollapsedCategoryIds((prev) =>
      prev.includes(id) ? prev.filter((entry) => entry !== id) : [...prev, id],
    );
  }, []);

  const groupedCart = useMemo(() => {
    const groups = buildGroupedCart(cart, categories);
    return groups.map((group, groupIndex) => {
      const priorCount = groups
        .slice(0, groupIndex)
        .reduce((sum, entry) => sum + entry.lines.length, 0);
      return {
        category: group.category,
        rows: group.lines.map((line, lineIndex) => ({
          line,
          index: priorCount + lineIndex + 1,
        })),
      };
    });
  }, [cart, categories]);

  const toggleCart = useCallback(() => {
    setCartOpen((open) => !open);
  }, []);

  const closeCart = useCallback(() => {
    setCartOpen(false);
  }, []);

  useEffect(() => {
    if (!categoriesLoaded) {
      void dispatch(fetchPurchaseCategories());
    }
  }, [categoriesLoaded, dispatch]);

  useEffect(() => {
    const queryLg = window.matchMedia('(min-width: 1024px)');
    const sync = () => setIsLg(queryLg.matches);
    sync();
    setCartOpen(queryLg.matches);
    setReady(true);
    queryLg.addEventListener('change', sync);
    return () => queryLg.removeEventListener('change', sync);
  }, []);

  // Этапы маршрута по умолчанию для быстрой заявки: от суммы не зависят, поэтому
  // спрашиваем один раз, без дебаунса.
  useEffect(() => {
    void dispatch(fetchPurchaseRoutePreview('FAST'))
      .then((preview) =>
        setRouteStages(preview.stages.map((stage) => stage.title)),
      )
      .catch(() => setRouteStages(null));
  }, [dispatch]);

  const handleSave = useCallback(
    async (submitAfterSave: boolean) => {
      if (isSaving) return;
      if (submitAfterSave && cart.length === 0) {
        toast.error('Добавьте хотя бы одну позицию перед подачей');
        return;
      }
      if (submitAfterSave && !confirmed) {
        toast.error('Подтвердите список перед подачей');
        return;
      }

      const items = cart.flatMap((line) => {
        const item = findCatalogItem(categories, line.itemId);
        return item
          ? [
            {
              name: item.name,
              quantity: line.quantity,
              unit: 'шт',
              estimatedPrice: 0,
              categoryItemId: item.id,
            },
          ]
          : [];
      });

      if (items.length === 0) {
        toast.error('Добавьте хотя бы одну позицию перед подачей');
        return;
      }

      setIsSubmitting(true);
      try {
        const payload = {
          createdAs: 'FAST' as const,
          title: buildTitle(cart, categories),
          items,
        };
        const serializedPayload = JSON.stringify(payload);
        let savedId = savedPurchase?.id;
        if (savedPurchase?.payload !== serializedPayload) {
          const saved = savedId !== undefined
            ? await dispatch(updatePurchase(savedId, payload))
            : await dispatch(createPurchase(payload));
          savedId = saved.id;
          setSavedPurchase({ id: saved.id, payload: serializedPayload });
        }
        if (savedId === undefined) return;

        if (submitAfterSave) {
          try {
            await dispatch(transitionPurchase(savedId, 'submit'));
          } catch {
            toast.error('Заявка сохранена, но не удалось отправить в отдел закупок');
            return;
          }
          toast.success('Заявка отправлена в отдел закупок');
        } else {
          toast.success('Черновик создан');
        }

        router.push(`/purchases?purchase=${savedId}`);
      } catch {
        // apiFetch показывает toast
      } finally {
        setIsSubmitting(false);
      }
    },
    [cart, categories, confirmed, dispatch, isSaving, router, savedPurchase],
  );

  const cartPanel = (
    <div className="flex h-full min-h-0 min-w-0 flex-col gap-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1">
          {!isLg ? (
            <Button
              isIconOnly
              size="sm"
              variant="ghost"
              aria-label="Вернуться к позициям"
              onPress={closeCart}
            >
              <ArrowLeft className="size-4" />
            </Button>
          ) : (
            <PurchaseDetailPanelToggle
              collapseLabel="Скрыть состав заявки"
              onClose={closeCart}
            />
          )}
          <h2 className="text-base font-semibold">Состав заявки</h2>
        </div>
        {cart.length > 0 ? (
          <div className="flex shrink-0 items-center gap-1">
            <Chip size="sm" variant="primary" color="accent">
              <Chip.Label>{cart.length}</Chip.Label>
            </Chip>
            <ButtonIcon
              label="Очистить список"
              size="sm"
              variant="ghost"
              onPress={() => {
                setCart([]);
                setCollapsedCategoryIds([]);
              }}
            >
              <BroomMotion className="size-4" />
            </ButtonIcon>
          </div>
        ) : null}
      </div>

      {cart.length === 0 ? (
        <EmptyState className="py-8">
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <ListCheck className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>Пока пусто</EmptyState.Title>
            <EmptyState.Description>
              Нажмите на карточку, чтобы добавить позицию.
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      ) : (
        <Table className="min-h-0 flex-1">
          <Table.ScrollContainer>
            <Table.Content aria-label="Позиции заявки">
              <Table.Header>
                <Table.Column id="index" className="w-12">
                  №
                </Table.Column>
                <Table.Column isRowHeader id="name">
                  Наименование
                </Table.Column>
                <Table.Column id="qty">Кол-во</Table.Column>
                <Table.Column id="actions" className="w-10" />
              </Table.Header>
              <Table.Body>
                {groupedCart.map(({ category, rows }) => {
                  const isOpen = !collapsedCategoryIds.includes(category.id);
                  return (
                    <Fragment key={category.id}>
                      <Table.Row id={`category-${category.id}`}>
                        <Table.Cell colSpan={4} className="bg-default/40 py-1">
                          <button
                            type="button"
                            className="text-foreground flex w-full items-center gap-1.5 text-left text-sm font-semibold"
                            aria-expanded={isOpen}
                            onClick={() => toggleCategory(category.id)}
                          >
                            <ChevronDown
                              className={cn(
                                'size-4 shrink-0 transition-transform',
                                !isOpen && '-rotate-90',
                              )}
                              aria-hidden
                            />
                            {category.name}
                          </button>
                        </Table.Cell>
                      </Table.Row>
                      {isOpen
                        ? rows.map(({ line, index }) => {
                          const item = findCatalogItem(
                            categories,
                            line.itemId,
                          );
                          const name = item?.name ?? 'Позиция';
                          return (
                            <Table.Row
                              key={line.itemId}
                              id={String(line.itemId)}
                            >
                              <Table.Cell className="text-muted tabular-nums">
                                {index}
                              </Table.Cell>
                              <Table.Cell className="min-w-0 font-medium">
                                <span className="text-pretty break-words">
                                  {name}
                                </span>
                              </Table.Cell>
                              <Table.Cell>
                                <QtyField
                                  value={line.quantity}
                                  ariaLabel={`Количество: ${name}`}
                                  onChange={(next) =>
                                    setQty(line.itemId, next)
                                  }
                                />
                              </Table.Cell>
                              <Table.Cell>
                                <Button
                                  isIconOnly
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Удалить ${name}`}
                                  onPress={() => setQty(line.itemId, 0)}
                                >
                                  <TrashBin className="size-4" />
                                </Button>
                              </Table.Cell>
                            </Table.Row>
                          );
                        })
                        : null}
                    </Fragment>
                  );
                })}
              </Table.Body>
            </Table.Content>
          </Table.ScrollContainer>
        </Table>
      )}

      <div className="border-border space-y-3 border-t pt-3">
        {routeStages !== null && routeStages.length > 0 ? (
          <p className="text-muted text-xs" role="status">
            Маршрут согласования: {routeStages.join(' → ')}
          </p>
        ) : null}

        <label className="flex cursor-pointer items-start gap-2 text-sm">
          <Checkbox
            aria-label="Подтверждение списка"
            isSelected={confirmed}
            onChange={setConfirmed}
          >
            <Checkbox.Content>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
            </Checkbox.Content>
          </Checkbox>
          <span>Подтверждаю список</span>
        </label>

        <div className="grid w-full grid-cols-1 gap-2 min-[360px]:grid-cols-2">
          <Button
            variant="secondary"
            className="w-full whitespace-normal"
            isPending={isSaving}
            onPress={() => void handleSave(false)}
          >
            Сохранить черновик
          </Button>
          <Button
            variant="primary"
            className="w-full whitespace-normal"
            isPending={isSaving}
            onPress={() => void handleSave(true)}
          >
            Подать заявку
          </Button>
        </div>
      </div>
    </div>
  );

  const catalogPane = (
    <div className="@container flex h-full min-h-0 min-w-0 flex-1 flex-col gap-3 px-2 pt-3 pb-3 md:px-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="secondary"
          className="shrink-0"
          onPress={() => {
            if (categoryId !== null) {
              setCategoryId(null);
              setQuery('');
              return;
            }
            router.push('/purchases');
          }}
        >
          <ArrowLeft className="size-4" /> Назад
        </Button>
        <h1 className="min-w-0 flex-1 truncate text-lg font-semibold md:text-xl">
          {selectedCategory
            ? selectedCategory.name
            : 'Быстрая заявка на закупку'}
        </h1>
        <div
          className={cn(
            'ml-auto flex min-w-0 items-center justify-end gap-2',
            selectedCategory && 'w-full basis-full sm:w-auto sm:basis-auto',
          )}
        >
          {selectedCategory ? (
            <SearchField
              aria-label="Поиск позиции"
              className="min-w-0 flex-1 sm:w-72"
              value={query}
              onChange={setQuery}
            >
              <SearchField.Group>
                <SearchField.SearchIcon />
                <SearchField.Input placeholder="Найти позицию" />
                <SearchField.ClearButton />
              </SearchField.Group>
            </SearchField>
          ) : null}
          <ButtonIcon
            label={isCartOpen ? 'Скрыть состав заявки' : 'Состав заявки'}
            size="sm"
            variant="tertiary"
            className="relative shrink-0"
            aria-pressed={isCartOpen}
            onPress={toggleCart}
          >
            <ListCheck className="size-4" />
            {cart.length > 0 ? (
              <span className="absolute -right-1 -top-1 rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
                {cart.length >= 100 ? '99+' : cart.length}
              </span>
            ) : null}
          </ButtonIcon>
        </div>
      </div>

      {!selectedCategory ? (
        categoriesLoading && categories.length === 0 ? (
          <div className="flex flex-1 items-center justify-center">
            <Spinner size="lg" color="accent" />
          </div>
        ) : categoriesError ? (
          <p className="text-danger p-6 text-sm" role="alert">
            {categoriesError}
          </p>
        ) : activeCategories.length === 0 ? (
          <EmptyState className="flex-1">
            <EmptyState.Header>
              <EmptyState.Title>Справочник пуст</EmptyState.Title>
              <EmptyState.Description>
                Категории и номенклатуру заводит отдел закупок.
              </EmptyState.Description>
            </EmptyState.Header>
          </EmptyState>
        ) : (
          <div className="flex min-h-0 flex-1 flex-wrap content-start justify-center gap-2 overflow-y-auto">
            {activeCategories.map((category) => (
              <Card
                key={category.id}
                className="group/art w-[calc((100%-0.5rem)/2)] @min-[30rem]:w-[calc((100%-1.5rem)/4)] max-w-72 min-w-0 overflow-hidden rounded-2xl p-1.5 gap-1.5"
              >
                <button
                  type="button"
                  className="block w-full text-left"
                  aria-label={category.name}
                  onClick={() => selectCategory(category.id)}
                >
                  <div className="aspect-[3/2] overflow-hidden rounded-xl">
                    <CatalogArt src={category.imageUrl} />
                  </div>
                  <Card.Header className="gap-0 px-2 py-1">
                    <Card.Title className="truncate text-sm leading-5">
                      {category.name}
                    </Card.Title>
                  </Card.Header>
                </button>
              </Card>
            ))}
          </div>
        )
      ) : (
        <div className="@container min-h-0 min-w-0 flex-1 overflow-y-auto">
          {visibleProducts.length === 0 ? (
            <p className="text-muted p-6 text-sm">Ничего не найдено.</p>
          ) : (
            <div className="flex flex-wrap justify-center gap-2">
              {visibleProducts.map((product) => (
                <ProductTile
                  key={product.id}
                  product={product}
                  quantity={qtyById[product.id] ?? 0}
                  onAdd={() =>
                    setQty(product.id, (qtyById[product.id] ?? 0) + 1)
                  }
                  onQty={(next) => setQty(product.id, next)}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );

  if (!isReady) {
    return null;
  }

  if (!isLg) {
    if (isCartOpen) {
      return (
        <div className={SHELL}>
          <div className="documents-flow-detail-panel rounded-none flex min-h-0 flex-1 flex-col overflow-y-auto">
            {cartPanel}
          </div>
        </div>
      );
    }

    return <div className={SHELL}>{catalogPane}</div>;
  }

  if (!isCartOpen) {
    return <div className={SHELL}>{catalogPane}</div>;
  }

  return (
    <div className={SHELL}>
      <Resizable
        autoSaveId="purchases:quick-cart"
        className="documents-flow-resizable h-full min-h-0"
        orientation="horizontal"
      >
        <Resizable.Panel
          id="purchases-quick-catalog"
          className="flex min-h-0 min-w-0 flex-col"
          defaultSize={CART_LIST_DEFAULT_SIZE}
          minSize={100 - CART_MAX_SIZE}
        >
          {catalogPane}
        </Resizable.Panel>
        <Resizable.Handle
          aria-label="Изменить ширину состава заявки"
          type="line"
          withIndicator
        />
        <Resizable.Panel
          id="purchases-quick-cart"
          className="documents-flow-detail-panel rounded-none border-separator flex min-h-0 min-w-0 flex-col overflow-hidden border-l shadow-sm"
          defaultSize={CART_DEFAULT_SIZE}
          maxSize={CART_MAX_SIZE}
          minSize={CART_MIN_SIZE}
        >
          {cartPanel}
        </Resizable.Panel>
      </Resizable>
    </div>
  );
}

function ProductTile({
  product,
  quantity,
  onAdd,
  onQty,
}: {
  product: PurchaseCategoryItem;
  quantity: number;
  onAdd: () => void;
  onQty: (next: number) => void;
}) {
  return (
    <Card
      className={cn(
        'group/art group relative h-full min-w-0 flex-none overflow-hidden rounded-2xl p-1.5 gap-1.5',
        'w-[calc((100%-0.5rem)/2)] @min-[30rem]:w-[calc((100%-1.5rem)/4)] max-w-72',
        quantity > 0 && 'ring-accent ring-2',
      )}
    >
      <button
        type="button"
        className="block w-full min-w-0 text-left"
        aria-label={`Добавить ${product.name}`}
        onClick={onAdd}
      >
        <Tooltip delay={1000}>
          <Tooltip.Trigger className="block w-full">
            <div className="bg-default/40 relative aspect-[3/2] overflow-hidden rounded-xl">
              <CatalogArt src={product.imageUrl} />
              {quantity > 0 ? (
                <span className="bg-accent text-accent-foreground absolute top-1.5 right-1.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold">
                  {quantity}
                </span>
              ) : null}
            </div>
          </Tooltip.Trigger>
          <Tooltip.Content>{product.name}</Tooltip.Content>
        </Tooltip>
        <Card.Header className="gap-0 px-1 pb-0.5">
          <Card.Title className="line-clamp-2 text-pretty text-xs leading-4">
            {product.name}
          </Card.Title>
        </Card.Header>
      </button>
      <div className="bg-background/90 pointer-events-none absolute top-2 left-2 z-10 flex flex-col rounded-lg opacity-0 shadow-sm group-hover:pointer-events-auto group-hover:opacity-100 group-has-[:focus-visible]:pointer-events-auto group-has-[:focus-visible]:opacity-100">
        <Button
          isIconOnly
          size="sm"
          variant="ghost"
          className="size-8 min-w-8"
          aria-label={`Увеличить: ${product.name}`}
          onPress={() => onQty(quantity + 1)}
        >
          <Plus className="size-4" />
        </Button>
        <Button
          isIconOnly
          size="sm"
          variant="ghost"
          className="size-8 min-w-8"
          aria-label={`Уменьшить: ${product.name}`}
          isDisabled={quantity === 0}
          onPress={() => onQty(quantity - 1)}
        >
          <Minus className="size-4" />
        </Button>
      </div>
    </Card>
  );
}
