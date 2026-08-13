'use client';

import { ArrowLeft, ShoppingCart, TrashBin } from '@gravity-ui/icons';
import {
  Button,
  Card,
  Checkbox,
  Chip,
  Label,
  NumberField,
  SearchField,
  Table,
  TextArea,
  TextField,
} from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { toast } from '@/components/Toast';
import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { createPurchase, fetchPurchaseRoutePreview, transitionPurchase } from '@/redux/purchases/purchasesThunk';

import { formatPurchaseAmount } from '../utils';
import {
  CATALOG_CATEGORIES,
  CATALOG_PRODUCTS,
  CATALOG_SECTIONS,
  productById,
  productSectionId,
  type CatalogCategoryId,
  type CatalogProduct,
  type CatalogSectionId,
} from './catalog';
import { ProductArt, SectionArt } from './ProductArt';

interface CartLine {
  productId: string;
  quantity: number;
}

const DEFAULT_JUSTIFICATION =
  'Для обеспечения деятельности отдела прошу закупить товары по перечню.';

function buildTitle(lines: CartLine[]): string {
  const products = lines
    .map((line) => productById[line.productId])
    .filter((product): product is CatalogProduct => Boolean(product));
  const names = products.map((product) => product.name).slice(0, 3);
  const sections = new Set(products.map(productSectionId));
  const prefix =
    sections.size === 1 && sections.has('water')
      ? 'Питьевая вода'
      : sections.size === 1
        ? 'Канцтовары'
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
      <NumberField.Group className="w-[132px]">
        <NumberField.DecrementButton />
        <NumberField.Input className="w-12 text-center" />
        <NumberField.IncrementButton />
      </NumberField.Group>
    </NumberField>
  );
}

export function QuickPurchaseKiosk() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const saveLoading = useAppSelector((state) => state.purchases.saveLoading);

  const [sectionId, setSectionId] = useState<CatalogSectionId | null>(null);
  const [categoryId, setCategoryId] = useState<CatalogCategoryId | 'all'>('all');
  const [query, setQuery] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [justification, setJustification] = useState(DEFAULT_JUSTIFICATION);
  const [confirmed, setConfirmed] = useState(false);
  const [routeSteps, setRouteSteps] = useState<string[] | null>(null);

  const qtyById = useMemo(
    () => Object.fromEntries(cart.map((line) => [line.productId, line.quantity])),
    [cart],
  );

  const setQty = useCallback((productId: string, quantity: number) => {
    const next = Math.max(0, Math.floor(quantity));
    setCart((prev) => {
      const without = prev.filter((line) => line.productId !== productId);
      return next > 0 ? [...without, { productId, quantity: next }] : without;
    });
  }, []);

  const sectionCategories = useMemo(
    () => (sectionId ? CATALOG_CATEGORIES.filter((category) => category.sectionId === sectionId) : []),
    [sectionId],
  );

  const visibleProducts = useMemo(() => {
    if (!sectionId) {
      return [];
    }
    const q = query.trim().toLowerCase();
    return CATALOG_PRODUCTS.filter((product) => {
      if (productSectionId(product) !== sectionId) {
        return false;
      }
      if (categoryId !== 'all' && product.categoryId !== categoryId) {
        return false;
      }
      return !q || product.name.toLowerCase().includes(q);
    });
  }, [categoryId, query, sectionId]);

  const selectSection = useCallback((next: CatalogSectionId) => {
    setSectionId(next);
    setCategoryId('all');
    setQuery('');
  }, []);

  const totalAmount = useMemo(
    () =>
      cart.reduce((sum, line) => {
        const product = productById[line.productId];
        return product ? sum + product.estimatedPrice * line.quantity : sum;
      }, 0),
    [cart],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void dispatch(fetchPurchaseRoutePreview('FAST', totalAmount))
        .then((preview) => setRouteSteps(preview.steps.map((step) => step.title)))
        .catch(() => setRouteSteps(null));
    }, 400);
    return () => clearTimeout(timer);
  }, [dispatch, totalAmount]);

  const handleSave = useCallback(
    async (submitAfterSave: boolean) => {
      if (submitAfterSave && cart.length === 0) {
        toast.error('Добавьте хотя бы одну позицию перед подачей');
        return;
      }
      if (submitAfterSave && !confirmed) {
        toast.error('Подтвердите пояснительную записку перед подачей');
        return;
      }
      if (submitAfterSave && !justification.trim()) {
        toast.error('Заполните пояснительную записку');
        return;
      }

      try {
        const saved = await dispatch(
          createPurchase({
            createdAs: 'FAST',
            title: buildTitle(cart),
            justification: justification.trim() || null,
            items: cart.map((line) => {
              const product = productById[line.productId];
              return {
                name: product.name,
                quantity: line.quantity,
                unit: product.unit,
                estimatedPrice: product.estimatedPrice,
                categoryItemId: null,
              };
            }),
          }),
        );

        if (submitAfterSave) {
          await dispatch(transitionPurchase(saved.id, 'submit'));
          toast.success('Заявка отправлена в отдел закупок');
        } else {
          toast.success('Черновик создан');
        }

        router.push(`/purchases/${saved.id}`);
      } catch {
        // apiFetch показывает toast
      }
    },
    [cart, confirmed, dispatch, justification, router],
  );

  const cartPanel = (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Корзина</h2>
        {cart.length > 0 ? (
          <Chip size="sm" variant="soft" color="accent">
            <Chip.Label>{cart.length}</Chip.Label>
          </Chip>
        ) : null}
      </div>

      {cart.length === 0 ? (
        <EmptyState className="py-8">
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <ShoppingCart className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>Пока пусто</EmptyState.Title>
            <EmptyState.Description>Нажмите на карточку, чтобы добавить позицию.</EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      ) : (
        <Table className="min-h-0 flex-1">
          <Table.ScrollContainer>
            <Table.Content aria-label="Позиции заявки">
              <Table.Header>
                <Table.Column isRowHeader>Наименование</Table.Column>
                <Table.Column>Кол-во</Table.Column>
                <Table.Column>Сумма, ₽</Table.Column>
                <Table.Column className="w-10" />
              </Table.Header>
              <Table.Body>
                {cart.map((line) => {
                  const product = productById[line.productId];
                  return (
                    <Table.Row key={line.productId} id={line.productId}>
                      <Table.Cell className="font-medium">
                        <span className="flex flex-col">
                          {product.name}
                          <span className="text-muted text-xs font-normal">
                            {formatPurchaseAmount(product.estimatedPrice)} / {product.unit}
                          </span>
                        </span>
                      </Table.Cell>
                      <Table.Cell>
                        <QtyField
                          value={line.quantity}
                          ariaLabel={`Количество: ${product.name}`}
                          onChange={(next) => setQty(line.productId, next)}
                        />
                      </Table.Cell>
                      <Table.Cell className="text-sm tabular-nums">
                        {formatPurchaseAmount(product.estimatedPrice * line.quantity)}
                      </Table.Cell>
                      <Table.Cell>
                        <Button
                          isIconOnly
                          size="sm"
                          variant="ghost"
                          aria-label={`Удалить ${product.name}`}
                          onPress={() => setQty(line.productId, 0)}
                        >
                          <TrashBin className="size-4" />
                        </Button>
                      </Table.Cell>
                    </Table.Row>
                  );
                })}
              </Table.Body>
            </Table.Content>
          </Table.ScrollContainer>
        </Table>
      )}

      <div className="border-border space-y-3 border-t pt-3">
        <p className="text-right text-sm">
          Итого: <span className="text-base font-semibold">{formatPurchaseAmount(totalAmount)}</span>
        </p>
        {routeSteps !== null && routeSteps.length > 0 ? (
          <p className="text-muted text-xs" role="status">
            Маршрут согласования: {routeSteps.join(' → ')}
          </p>
        ) : null}

        <TextField>
          <Label>Пояснительная записка</Label>
          <TextArea
            rows={3}
            value={justification}
            onChange={(event) => setJustification(event.target.value)}
            placeholder="Почему закупка необходима"
          />
        </TextField>

        <label className="flex cursor-pointer items-start gap-2 text-sm">
          <Checkbox aria-label="Подтверждение пояснительной записки" isSelected={confirmed} onChange={setConfirmed}>
            <Checkbox.Content>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
            </Checkbox.Content>
          </Checkbox>
          <span>Подтверждаю пояснительную записку: закупка необходима, сведения достоверны</span>
        </label>

        <div className="flex flex-col gap-2">
          <Button variant="secondary" isPending={saveLoading} onPress={() => void handleSave(false)}>
            Сохранить черновик
          </Button>
          <Button variant="primary" isPending={saveLoading} onPress={() => void handleSave(true)}>
            Создать и подать в отдел закупок
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col gap-3 px-2 pt-3 pb-3 md:px-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          size="sm"
          variant="secondary"
          onPress={() => {
            if (sectionId) {
              setSectionId(null);
              setCategoryId('all');
              setQuery('');
              return;
            }
            router.push('/purchases');
          }}
        >
          <ArrowLeft className="size-4" /> Назад
        </Button>
        <h1 className="text-xl font-semibold">
          {sectionId ? CATALOG_SECTIONS.find((section) => section.id === sectionId)?.name : 'Быстрая заявка на закупку'}
        </h1>
        {sectionId ? (
          <SearchField aria-label="Поиск позиции" className="ml-auto w-full sm:w-72" value={query} onChange={setQuery}>
            <SearchField.Group>
              <SearchField.SearchIcon />
              <SearchField.Input placeholder="Найти позицию" />
              <SearchField.ClearButton />
            </SearchField.Group>
          </SearchField>
        ) : null}
      </div>

      {!sectionId ? (
        <div className={cart.length > 0 ? 'grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]' : 'min-h-0 flex-1'}>
          <div className="grid min-h-0 content-center gap-4 sm:grid-cols-2">
            {CATALOG_SECTIONS.map((section) => (
              <Card key={section.id} className="overflow-hidden">
                <button
                  type="button"
                  className="block w-full text-left"
                  aria-label={section.name}
                  onClick={() => selectSection(section.id)}
                >
                  <div className="aspect-[16/10] overflow-hidden">
                    <SectionArt sectionId={section.id} />
                  </div>
                  <Card.Header>
                    <Card.Title className="text-xl">{section.name}</Card.Title>
                  </Card.Header>
                </button>
              </Card>
            ))}
          </div>
          {cart.length > 0 ? (
            <aside className="border-border bg-surface hidden min-h-0 rounded-2xl border p-4 lg:flex lg:flex-col">
              {cartPanel}
            </aside>
          ) : null}
        </div>
      ) : (
        <div
          className={
            sectionCategories.length > 1
              ? 'grid min-h-0 flex-1 gap-3 lg:grid-cols-[200px_minmax(0,1fr)_minmax(320px,400px)]'
              : 'grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]'
          }
        >
          {sectionCategories.length > 1 ? (
            <nav className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-y-auto" aria-label="Категории">
              <CategoryButton
                active={categoryId === 'all'}
                label="Все"
                onPress={() => setCategoryId('all')}
              />
              {sectionCategories.map((category) => (
                <CategoryButton
                  key={category.id}
                  active={categoryId === category.id}
                  label={category.name}
                  onPress={() => setCategoryId(category.id)}
                />
              ))}
            </nav>
          ) : null}

          <div className="min-h-0 overflow-y-auto">
            {visibleProducts.length === 0 ? (
              <p className="text-muted p-6 text-sm">Ничего не найдено.</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
                {visibleProducts.map((product) => (
                  <ProductTile
                    key={product.id}
                    product={product}
                    quantity={qtyById[product.id] ?? 0}
                    onAdd={() => setQty(product.id, (qtyById[product.id] ?? 0) + 1)}
                    onQty={(next) => setQty(product.id, next)}
                  />
                ))}
              </div>
            )}
          </div>

          <aside className="border-border bg-surface hidden min-h-0 rounded-2xl border p-4 lg:flex lg:flex-col">
            {cartPanel}
          </aside>
        </div>
      )}

      {sectionId || cart.length > 0 ? (
        <div className="border-border bg-surface rounded-2xl border p-4 lg:hidden">{cartPanel}</div>
      ) : null}
    </div>
  );
}

function CategoryButton({
  active,
  label,
  onPress,
}: {
  active: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Button
      variant={active ? 'primary' : 'secondary'}
      className="shrink-0 lg:w-full lg:justify-start"
      onPress={onPress}
    >
      {label}
    </Button>
  );
}

function ProductTile({
  product,
  quantity,
  onAdd,
  onQty,
}: {
  product: CatalogProduct;
  quantity: number;
  onAdd: () => void;
  onQty: (next: number) => void;
}) {
  return (
    <Card className={cn('overflow-hidden', quantity > 0 && 'ring-accent ring-2')}>
      <button
        type="button"
        className="block w-full text-left"
        aria-label={`Добавить ${product.name}`}
        onClick={onAdd}
      >
        <div className="bg-default/40 relative aspect-[4/3] overflow-hidden">
          <ProductArt product={product} />
          {quantity > 0 ? (
            <span className="bg-accent text-accent-foreground absolute top-2 right-2 rounded-full px-2 py-0.5 text-xs font-semibold">
              {quantity}
            </span>
          ) : null}
        </div>
        <Card.Header className="gap-1">
          <Card.Title className="line-clamp-2 text-sm leading-5">{product.name}</Card.Title>
          <Card.Description>
            {formatPurchaseAmount(product.estimatedPrice)} / {product.unit}
          </Card.Description>
        </Card.Header>
      </button>
      {quantity > 0 ? (
        <Card.Footer className="justify-center pt-0">
          <QtyField value={quantity} ariaLabel={`Количество: ${product.name}`} onChange={onQty} />
        </Card.Footer>
      ) : null}
    </Card>
  );
}
