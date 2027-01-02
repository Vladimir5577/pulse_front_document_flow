'use client';

import { ChevronDown, ChevronRight } from '@gravity-ui/icons';
import { Label, Popover } from '@heroui/react';
import { useCallback, useId, useMemo, useState, type ReactNode } from 'react';

import type { InventoryCategory } from '@/types/features/inventory';

const INDENT_STEP_PX = 16;

type SpecialOption = { value: string; label: string };

type InventoryCategorySelectProps = {
  label: string;
  /** id категории строкой либо value одного из `options`. */
  value: string;
  onChange: (value: string) => void;
  /** Уже отфильтрованный вызывающим набор: только доступные, без своей ветки и т. п. */
  categories: InventoryCategory[];
  /** Пункты над деревом: «— Все —», «Без категории», «Верхний уровень»… */
  options?: readonly SpecialOption[];
  className?: string;
};

/**
 * Выбор категории деревом, как выбор организации на странице пользователей:
 * ветки сворачиваются стрелкой, выбрать можно узел любого уровня — и «Оргтехнику»
 * целиком, и «Мини ПК» внутри неё.
 */
export function InventoryCategorySelect({
  label,
  value,
  onChange,
  categories,
  options = [],
  className,
}: InventoryCategorySelectProps) {
  const labelId = useId();
  const [isOpen, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

  // Корень — категория без родителя или с родителем, которого в наборе нет
  // (отфильтрован вызывающим): иначе она пропала бы из выбора вместе с ним.
  const { roots, children, byId } = useMemo(() => {
    const ids = new Set(categories.map((category) => category.id));
    const childMap = new Map<number, InventoryCategory[]>();
    const rootList: InventoryCategory[] = [];
    for (const category of categories) {
      if (category.parentId !== null && ids.has(category.parentId)) {
        childMap.set(category.parentId, [...(childMap.get(category.parentId) ?? []), category]);
      } else {
        rootList.push(category);
      }
    }

    return {
      roots: rootList,
      children: childMap,
      byId: new Map(categories.map((category) => [category.id, category])),
    };
  }, [categories]);

  // При открытии раскрываем путь к выбранной категории — её сразу видно.
  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (open) {
        const path = new Set<number>();
        let current = byId.get(Number(value))?.parentId ?? null;
        while (current !== null && !path.has(current)) {
          path.add(current);
          current = byId.get(current)?.parentId ?? null;
        }
        setExpanded(path);
      }
      setOpen(open);
    },
    [byId, value],
  );

  const select = useCallback(
    (next: string) => {
      onChange(next);
      setOpen(false);
    },
    [onChange],
  );

  const toggle = useCallback((id: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const scrollSelectedIntoView = useCallback((node: HTMLButtonElement | null) => {
    if (node !== null) {
      requestAnimationFrame(() => node.scrollIntoView({ block: 'center' }));
    }
  }, []);

  const rows = useMemo(() => {
    const out: ReactNode[] = [];

    const walk = (category: InventoryCategory, level: number) => {
      const nested = children.get(category.id) ?? [];
      const isExpanded = expanded.has(category.id);
      const isSelected = value === String(category.id);

      out.push(
        <div
          key={category.id}
          className="flex w-full items-center gap-0.5"
          style={{ paddingInlineStart: level * INDENT_STEP_PX }}
        >
          {nested.length > 0 ? (
            <button
              type="button"
              aria-label={isExpanded ? 'Свернуть' : 'Раскрыть'}
              className="text-muted hover:bg-default flex size-6 shrink-0 items-center justify-center rounded-md hover:text-current"
              onClick={() => toggle(category.id)}
            >
              <ChevronRight className={`size-3.5 transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
            </button>
          ) : (
            <span className="size-6 shrink-0" aria-hidden />
          )}
          <button
            ref={isSelected ? scrollSelectedIntoView : undefined}
            type="button"
            className={`hover:bg-default min-w-0 flex-1 truncate rounded-md px-2 py-1.5 text-left text-sm ${
              isSelected ? 'bg-default font-medium' : ''
            }`}
            onClick={() => select(String(category.id))}
          >
            {category.name}
          </button>
        </div>,
      );

      if (isExpanded) {
        for (const child of nested) walk(child, level + 1);
      }
    };

    for (const root of roots) walk(root, 0);

    return out;
  }, [children, expanded, roots, scrollSelectedIntoView, select, toggle, value]);

  const triggerLabel =
    options.find((option) => option.value === value)?.label
    ?? byId.get(Number(value))?.path
    ?? 'Выберите категорию';

  return (
    <div className={`flex w-full flex-col gap-1 ${className ?? ''}`}>
      <Label id={labelId}>{label}</Label>
      <Popover isOpen={isOpen} onOpenChange={handleOpenChange}>
        <Popover.Trigger>
          <button
            type="button"
            aria-labelledby={labelId}
            className="rounded-field border-field-border bg-field text-field-foreground shadow-field focus-visible:outline-2 focus-visible:outline-focus hover:bg-field-hover relative isolate flex min-h-9 w-full items-center justify-between gap-2 border px-3 py-2 text-sm outline-none transition-colors"
          >
            <span className="truncate">{triggerLabel}</span>
            <ChevronDown
              className={`text-field-placeholder size-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
            />
          </button>
        </Popover.Trigger>
        <Popover.Content className="w-max max-w-[400px] min-w-(--trigger-width) p-2">
          <Popover.Dialog className="max-h-120 overflow-x-hidden overflow-y-auto p-1">
            {/* Пустое место под стрелку, как у строк дерева: иначе служебные пункты
                начинались бы левее названий категорий. */}
            {options.map((option) => (
              <div key={option.value} className="flex w-full items-center gap-0.5">
                <span className="size-6 shrink-0" aria-hidden />
                <button
                  ref={value === option.value ? scrollSelectedIntoView : undefined}
                  type="button"
                  className={`hover:bg-default min-w-0 flex-1 truncate rounded-md px-2 py-1.5 text-left text-sm ${
                    value === option.value ? 'bg-default font-medium' : ''
                  }`}
                  onClick={() => select(option.value)}
                >
                  {option.label}
                </button>
              </div>
            ))}
            {rows}
          </Popover.Dialog>
        </Popover.Content>
      </Popover>
    </div>
  );
}
