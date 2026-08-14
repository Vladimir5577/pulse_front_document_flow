"use client";

import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BroomMotion,
  ListCheck,
  Minus,
  Plus,
  TrashBin,
} from "@gravity-ui/icons";
import type { SortDescriptor } from "@heroui/react";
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
  Tooltip,
} from "@heroui/react";
import { EmptyState, Resizable } from "@heroui-pro/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { ButtonIcon } from "@/components/ButtonIcon";
import { toast } from "@/components/Toast";
import "@/features/DocumentsFlow/documentsFlowResizable.css";
import { cn } from "@/lib/utils";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import {
  createPurchase,
  fetchPurchaseRoutePreview,
  transitionPurchase,
} from "@/redux/purchases/purchasesThunk";

import { PurchaseDetailPanelToggle } from "../components/PurchaseDetailPanelToggle";
import {
  CATALOG_CATEGORIES,
  CATALOG_PRODUCTS,
  CATALOG_SECTIONS,
  productById,
  productFullName,
  productMeta,
  productSectionId,
  type CatalogCategoryId,
  type CatalogProduct,
  type CatalogSectionId,
} from "./catalog";
import { ProductArt, SectionArt } from "./ProductArt";

interface CartLine {
  productId: string;
  quantity: number;
}

const DEFAULT_JUSTIFICATION =
  "Для обеспечения деятельности отдела прошу закупить товары по перечню.";

const CART_MIN_SIZE = 28;
const CART_DEFAULT_SIZE = 34;
const CART_MAX_SIZE = 42;
const CART_LIST_DEFAULT_SIZE = 100 - CART_DEFAULT_SIZE;
const SHELL =
  "flex h-[calc(100dvh-4rem)] min-h-0 min-w-0 flex-col overflow-hidden";

function buildTitle(lines: CartLine[]): string {
  const products = lines
    .map((line) => productById[line.productId])
    .filter((product): product is CatalogProduct => Boolean(product));
  const names = products.map(productFullName).slice(0, 3);
  const sections = new Set(products.map(productSectionId));
  const prefix =
    sections.size === 1 && sections.has("water")
      ? "Питьевая вода"
      : sections.size === 1
        ? "Канцтовары"
        : "Заявка";
  return names.length > 0 ? `${prefix}: ${names.join(", ")}` : prefix;
}

function SortHeader({
  label,
  sortDirection,
}: {
  label: string;
  sortDirection?: "ascending" | "descending";
}) {
  return (
    <span className="text-accent inline-flex items-center gap-1">
      <span>{label}</span>
      {sortDirection === "ascending" ? (
        <ArrowUp className="size-3.5 shrink-0" aria-hidden />
      ) : null}
      {sortDirection === "descending" ? (
        <ArrowDown className="size-3.5 shrink-0" aria-hidden />
      ) : null}
    </span>
  );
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

export function QuickPurchaseKiosk() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const saveLoading = useAppSelector((state) => state.purchases.saveLoading);

  const [sectionId, setSectionId] = useState<CatalogSectionId | null>(null);
  const [categoryId, setCategoryId] = useState<CatalogCategoryId | "all">(
    "all",
  );
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [sortDescriptor, setSortDescriptor] = useState<SortDescriptor>({
    column: "index",
    direction: "ascending",
  });
  const [justification, setJustification] = useState(DEFAULT_JUSTIFICATION);
  const [confirmed, setConfirmed] = useState(false);
  const [routeSteps, setRouteSteps] = useState<string[] | null>(null);
  const [isCartOpen, setCartOpen] = useState(false);
  const [isLg, setIsLg] = useState(false);
  const [isReady, setReady] = useState(false);

  const qtyById = useMemo(
    () =>
      Object.fromEntries(cart.map((line) => [line.productId, line.quantity])),
    [cart],
  );

  const setQty = useCallback((productId: string, quantity: number) => {
    const next = Math.max(0, Math.floor(quantity));
    setCart((prev) => {
      const index = prev.findIndex((line) => line.productId === productId);
      if (next <= 0) {
        return index === -1
          ? prev
          : prev.filter((line) => line.productId !== productId);
      }
      if (index === -1) {
        return [...prev, { productId, quantity: next }];
      }
      return prev.map((line, lineIndex) =>
        lineIndex === index ? { ...line, quantity: next } : line,
      );
    });
  }, []);

  const sectionCategories = useMemo(
    () =>
      sectionId
        ? CATALOG_CATEGORIES.filter(
            (category) => category.sectionId === sectionId,
          )
        : [],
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
      if (categoryId !== "all" && product.categoryId !== categoryId) {
        return false;
      }
      return !q || productFullName(product).toLowerCase().includes(q);
    });
  }, [categoryId, query, sectionId]);

  const selectSection = useCallback((next: CatalogSectionId) => {
    setSectionId(next);
    setCategoryId("all");
    setQuery("");
  }, []);

  const sortedCart = useMemo(() => {
    const rows = cart.map((line, index) => ({ line, index: index + 1 }));
    const column = String(sortDescriptor.column);
    const dir = sortDescriptor.direction === "descending" ? -1 : 1;
    return [...rows].sort((a, b) => {
      if (column === "qty") {
        return (a.line.quantity - b.line.quantity) * dir;
      }
      if (column === "name") {
        const leftProduct = productById[a.line.productId];
        const rightProduct = productById[b.line.productId];
        const left = leftProduct ? productFullName(leftProduct) : "";
        const right = rightProduct ? productFullName(rightProduct) : "";
        return left.localeCompare(right, "ru") * dir;
      }
      return (a.index - b.index) * dir;
    });
  }, [cart, sortDescriptor]);

  const totalAmount = useMemo(
    () =>
      cart.reduce((sum, line) => {
        const product = productById[line.productId];
        return product ? sum + product.estimatedPrice * line.quantity : sum;
      }, 0),
    [cart],
  );

  const toggleCart = useCallback(() => {
    setCartOpen((open) => !open);
  }, []);

  const closeCart = useCallback(() => {
    setCartOpen(false);
  }, []);

  useEffect(() => {
    const queryLg = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsLg(queryLg.matches);
    sync();
    setReady(true);
    queryLg.addEventListener("change", sync);
    return () => queryLg.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void dispatch(fetchPurchaseRoutePreview("FAST", totalAmount))
        .then((preview) =>
          setRouteSteps(preview.steps.map((step) => step.title)),
        )
        .catch(() => setRouteSteps(null));
    }, 400);
    return () => clearTimeout(timer);
  }, [dispatch, totalAmount]);

  const handleSave = useCallback(
    async (submitAfterSave: boolean) => {
      if (submitAfterSave && cart.length === 0) {
        toast.error("Добавьте хотя бы одну позицию перед подачей");
        return;
      }
      if (submitAfterSave && !confirmed) {
        toast.error("Подтвердите пояснительную записку перед подачей");
        return;
      }
      if (submitAfterSave && !justification.trim()) {
        toast.error("Заполните пояснительную записку");
        return;
      }

      try {
        const saved = await dispatch(
          createPurchase({
            createdAs: "FAST",
            title: buildTitle(cart),
            justification: justification.trim() || null,
            items: cart.map((line) => {
              const product = productById[line.productId];
              return {
                name: productFullName(product),
                quantity: line.quantity,
                unit: product.unit,
                estimatedPrice: product.estimatedPrice,
                categoryItemId: null,
              };
            }),
          }),
        );

        if (submitAfterSave) {
          await dispatch(transitionPurchase(saved.id, "submit"));
          toast.success("Заявка отправлена в отдел закупок");
        } else {
          toast.success("Черновик создан");
        }

        router.push(`/purchases/${saved.id}`);
      } catch {
        // apiFetch показывает toast
      }
    },
    [cart, confirmed, dispatch, justification, router],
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
              onPress={() => setCart([])}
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
            <Table.Content
              aria-label="Позиции заявки"
              sortDescriptor={sortDescriptor}
              onSortChange={setSortDescriptor}
            >
              <Table.Header>
                <Table.Column allowsSorting id="index" className="w-12">
                  {({ sortDirection }) => (
                    <SortHeader label="№" sortDirection={sortDirection} />
                  )}
                </Table.Column>
                <Table.Column allowsSorting isRowHeader id="name">
                  {({ sortDirection }) => (
                    <SortHeader
                      label="Наименование"
                      sortDirection={sortDirection}
                    />
                  )}
                </Table.Column>
                <Table.Column allowsSorting id="qty">
                  {({ sortDirection }) => (
                    <SortHeader label="Кол-во" sortDirection={sortDirection} />
                  )}
                </Table.Column>
                <Table.Column id="actions" className="w-10" />
              </Table.Header>
              <Table.Body>
                {sortedCart.map(({ line, index }) => {
                  const product = productById[line.productId];
                  return (
                    <Table.Row key={line.productId} id={line.productId}>
                      <Table.Cell className="text-muted tabular-nums">
                        {index}
                      </Table.Cell>
                      <Table.Cell className="min-w-0 font-medium">
                        <span className="flex min-w-0 flex-col">
                          <span className="text-pretty break-words">
                            {product.name}
                          </span>
                          <span className="text-muted text-xs font-normal">
                            {productMeta(product)}
                          </span>
                        </span>
                      </Table.Cell>
                      <Table.Cell>
                        <QtyField
                          value={line.quantity}
                          ariaLabel={`Количество: ${productFullName(product)}`}
                          onChange={(next) => setQty(line.productId, next)}
                        />
                      </Table.Cell>
                      <Table.Cell>
                        <Button
                          isIconOnly
                          size="sm"
                          variant="ghost"
                          aria-label={`Удалить ${productFullName(product)}`}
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
        {routeSteps !== null && routeSteps.length > 0 ? (
          <p className="text-muted text-xs" role="status">
            Маршрут согласования: {routeSteps.join(" → ")}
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
          <Checkbox
            aria-label="Подтверждение пояснительной записки"
            isSelected={confirmed}
            onChange={setConfirmed}
          >
            <Checkbox.Content>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
            </Checkbox.Content>
          </Checkbox>
          <span>
            Подтверждаю пояснительную записку: закупка необходима, сведения
            достоверны
          </span>
        </label>

        <div className="grid w-full grid-cols-1 gap-2 min-[360px]:grid-cols-2">
          <Button
            variant="secondary"
            className="w-full whitespace-normal"
            isPending={saveLoading}
            onPress={() => void handleSave(false)}
          >
            Сохранить черновик
          </Button>
          <Button
            variant="primary"
            className="w-full whitespace-normal"
            isPending={saveLoading}
            onPress={() => void handleSave(true)}
          >
            Подать в отдел закупок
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
            if (sectionId) {
              setSectionId(null);
              setCategoryId("all");
              setQuery("");
              return;
            }
            router.push("/purchases");
          }}
        >
          <ArrowLeft className="size-4" /> Назад
        </Button>
        <h1 className="min-w-0 flex-1 truncate text-lg font-semibold md:text-xl">
          {sectionId
            ? CATALOG_SECTIONS.find((section) => section.id === sectionId)?.name
            : "Быстрая заявка на закупку"}
        </h1>
        <div
          className={cn(
            "ml-auto flex min-w-0 items-center justify-end gap-2",
            sectionId && "w-full basis-full sm:w-auto sm:basis-auto",
          )}
        >
          {sectionId ? (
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
            label={isCartOpen ? "Скрыть состав заявки" : "Состав заявки"}
            size="sm"
            variant="tertiary"
            className="relative shrink-0"
            aria-pressed={isCartOpen}
            onPress={toggleCart}
          >
            <ListCheck className="size-4" />
            {cart.length > 0 ? (
              <span className="absolute -right-1 -top-1 rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
                {cart.length >= 100 ? "99+" : cart.length}
              </span>
            ) : null}
          </ButtonIcon>
        </div>
      </div>

      {sectionId && sectionCategories.length > 1 ? (
        <nav
          className="bg-surface/85 border-border/70 grid grid-cols-2 gap-1.5 rounded-2xl border p-1.5 shadow-sm backdrop-blur-sm @min-[41rem]:grid-cols-4"
          aria-label="Категории"
        >
          <CategoryChip
            active={categoryId === "all"}
            label="Все"
            count={
              CATALOG_PRODUCTS.filter(
                (product) => productSectionId(product) === sectionId,
              ).length
            }
            onPress={() => setCategoryId("all")}
          />
          {sectionCategories.map((category) => (
            <CategoryChip
              key={category.id}
              active={categoryId === category.id}
              label={category.name}
              count={
                CATALOG_PRODUCTS.filter(
                  (product) => product.categoryId === category.id,
                ).length
              }
              onPress={() => setCategoryId(category.id)}
            />
          ))}
        </nav>
      ) : null}

      {!sectionId ? (
        <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto @xl:grid-cols-2">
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
      ) : (
        <div className="@container min-h-0 min-w-0 flex-1 overflow-y-auto">
          {visibleProducts.length === 0 ? (
            <p className="text-muted p-6 text-sm">Ничего не найдено.</p>
          ) : (
            <div className="flex flex-wrap justify-center gap-2 sm:gap-3">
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

function CategoryChip({
  active,
  count,
  label,
  onPress,
}: {
  active: boolean;
  count: number;
  label: string;
  onPress: () => void;
}) {
  return (
    <Button
      size="sm"
      variant={active ? "primary" : "secondary"}
      aria-pressed={active}
      className="h-8 w-full min-w-0 justify-center gap-1.5 whitespace-nowrap rounded-full px-3 shadow-sm"
      onPress={onPress}
    >
      {label}
      <span
        className={cn(
          "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums",
          active ? "bg-white/20" : "bg-foreground/10 text-muted",
        )}
      >
        {count}
      </span>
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
    <Card
      className={cn(
        "group relative h-full min-w-0 flex-none overflow-hidden",
        "w-[calc((100%-0.5rem)/2)] sm:w-[calc((100%-0.75rem)/2)] @xl:w-[calc((100%-1.5rem)/3)] @4xl:w-[calc((100%-2.25rem)/4)]",
        quantity > 0 && "ring-accent ring-2",
      )}
    >
      <button
        type="button"
        className="block w-full min-w-0 text-left"
        aria-label={`Добавить ${productFullName(product)}`}
        onClick={onAdd}
      >
        <Tooltip delay={1000}>
          <Tooltip.Trigger className="block w-full">
            <div className="bg-default/40 relative aspect-[4/3] overflow-hidden">
              <ProductArt product={product} />
              {quantity > 0 ? (
                <span className="bg-accent text-accent-foreground absolute top-2 right-2 rounded-full px-2 py-0.5 text-xs font-semibold">
                  {quantity}
                </span>
              ) : null}
            </div>
          </Tooltip.Trigger>
          <Tooltip.Content>{productFullName(product)}</Tooltip.Content>
        </Tooltip>
        <Card.Header className="gap-0.5">
          <Card.Title className="line-clamp-2 min-h-10 text-pretty text-sm leading-5">
            {product.name}
          </Card.Title>
          <Card.Description className="line-clamp-1 text-xs leading-4">
            {productMeta(product)}
          </Card.Description>
        </Card.Header>
      </button>
      <div className="bg-background/90 pointer-events-none absolute top-2 left-2 z-10 flex flex-col rounded-lg opacity-0 shadow-sm group-hover:pointer-events-auto group-hover:opacity-100 group-has-[:focus-visible]:pointer-events-auto group-has-[:focus-visible]:opacity-100">
        <Button
          isIconOnly
          size="sm"
          variant="ghost"
          className="size-8 min-w-8"
          aria-label={`Увеличить: ${productFullName(product)}`}
          onPress={() => onQty(quantity + 1)}
        >
          <Plus className="size-4" />
        </Button>
        <Button
          isIconOnly
          size="sm"
          variant="ghost"
          className="size-8 min-w-8"
          aria-label={`Уменьшить: ${productFullName(product)}`}
          isDisabled={quantity === 0}
          onPress={() => onQty(quantity - 1)}
        >
          <Minus className="size-4" />
        </Button>
      </div>
    </Card>
  );
}
