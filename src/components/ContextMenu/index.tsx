'use client';

import { Check } from '@gravity-ui/icons';
import { Chip, Label, Menu, Separator, Surface } from '@heroui/react';
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '@/lib/utils';

import type {
  ContextMenuAction,
  ContextMenuAnchorRect,
  ContextMenuChipGroup,
  ContextMenuSection,
} from './types';

export type {
  ContextMenuAction,
  ContextMenuAnchorRect,
  ContextMenuChip,
  ContextMenuChipColor,
  ContextMenuChipGroup,
  ContextMenuSection,
} from './types';

const VIEWPORT_PADDING = 12;
const ANCHOR_GAP = 6;
const SECTION_ORDER: readonly ContextMenuSection[] = [
  'primary',
  'domain',
  'secondary',
  'danger',
];

/** Гарантирует, что одновременно на экране открыто не более одного ContextMenu. */
let activeContextMenu: { id: symbol; close: () => void } | null = null;

type GroupedMenuSection = {
  key: ContextMenuSection;
  items: ContextMenuAction[];
};

export type ContextMenuProps = {
  isOpen: boolean;
  position?: { x: number; y: number } | null;
  anchorRect?: ContextMenuAnchorRect | null;
  title?: string;
  subtitle?: string;
  actions: ContextMenuAction[];
  chipGroup?: ContextMenuChipGroup | null;
  onClose: () => void;
};

export function ContextMenu({
  isOpen,
  position = null,
  anchorRect = null,
  title,
  subtitle,
  actions,
  chipGroup,
  onClose,
}: ContextMenuProps) {
  const [mounted, setMounted] = useState(false);
  const menuWrapperRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });

  const [coords, setCoords] = useState<{ left: number; top: number; ready: boolean }>({
    left: 0,
    top: 0,
    ready: false,
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  const sections = useMemo<GroupedMenuSection[]>(() => {
    const grouped = new Map<ContextMenuSection, ContextMenuAction[]>();
    for (const action of actions) {
      const section = action.section ?? 'primary';
      const list = grouped.get(section) ?? [];
      list.push(action);
      grouped.set(section, list);
    }
    return SECTION_ORDER.map((key) => ({
      key,
      items: grouped.get(key) ?? [],
    })).filter((group) => group.items.length > 0);
  }, [actions]);

  const actionById = useMemo(() => {
    const map = new Map<string, ContextMenuAction>();
    for (const action of actions) {
      map.set(action.id, action);
    }
    return map;
  }, [actions]);

  const disabledKeys = useMemo(
    () => new Set(actions.filter((action) => action.disabled).map((action) => action.id)),
    [actions],
  );

  const chipItemsCount = chipGroup?.items.length ?? 0;
  const canRender =
    mounted &&
    isOpen &&
    Boolean(position || anchorRect) &&
    (actions.length > 0 || chipItemsCount > 0);

  useLayoutEffect(() => {
    const el = menuWrapperRef.current;
    if (!canRender || !el) {
      setCoords((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }

    const updatePosition = () => {
      const rect = el.getBoundingClientRect();
      const vw = Math.min(
        window.innerWidth,
        document.documentElement.clientWidth || window.innerWidth,
      );
      const vh = Math.min(
        window.innerHeight,
        document.documentElement.clientHeight || window.innerHeight,
      );

      let rawLeft: number;
      let rawTop: number;

      if (anchorRect) {
        const alignedEnd = anchorRect.right - rect.width;
        const alignedStart = anchorRect.left;
        if (alignedEnd >= VIEWPORT_PADDING && alignedEnd + rect.width <= vw - VIEWPORT_PADDING) {
          rawLeft = alignedEnd;
        } else if (
          alignedStart >= VIEWPORT_PADDING &&
          alignedStart + rect.width <= vw - VIEWPORT_PADDING
        ) {
          rawLeft = alignedStart;
        } else {
          rawLeft = Math.max(VIEWPORT_PADDING, Math.min(alignedEnd, vw - rect.width - VIEWPORT_PADDING));
        }

        const belowTop = anchorRect.bottom + ANCHOR_GAP;
        const aboveTop = anchorRect.top - ANCHOR_GAP - rect.height;
        if (belowTop + rect.height <= vh - VIEWPORT_PADDING) {
          rawTop = Math.max(VIEWPORT_PADDING, belowTop);
        } else if (aboveTop >= VIEWPORT_PADDING) {
          rawTop = aboveTop;
        } else {
          rawTop = Math.max(VIEWPORT_PADDING, vh - rect.height - VIEWPORT_PADDING);
        }
      } else if (position) {
        const fitsRight = position.x + rect.width <= vw - VIEWPORT_PADDING;
        const fitsLeft = position.x - rect.width >= VIEWPORT_PADDING;
        rawLeft = fitsRight
          ? Math.max(VIEWPORT_PADDING, position.x)
          : fitsLeft
            ? position.x - rect.width
            : Math.max(VIEWPORT_PADDING, vw - rect.width - VIEWPORT_PADDING);

        const fitsBelow = position.y + rect.height <= vh - VIEWPORT_PADDING;
        const fitsAbove = position.y - rect.height >= VIEWPORT_PADDING;
        rawTop = fitsBelow
          ? Math.max(VIEWPORT_PADDING, position.y)
          : fitsAbove
            ? position.y - rect.height
            : Math.max(VIEWPORT_PADDING, vh - rect.height - VIEWPORT_PADDING);
      } else {
        return;
      }

      const nextLeft = Math.round(rawLeft);
      const nextTop = Math.round(rawTop);

      setCoords((prev) =>
        prev.ready && prev.left === nextLeft && prev.top === nextTop
          ? prev
          : { left: nextLeft, top: nextTop, ready: true },
      );
    };

    updatePosition();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updatePosition) : null;
    resizeObserver?.observe(el);
    window.addEventListener('resize', updatePosition);

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', updatePosition);
    };
  }, [actions.length, anchorRect, canRender, chipItemsCount, position]);

  useEffect(() => {
    if (!canRender) return;

    const myId = Symbol('ContextMenu');
    const closeSelf = () => onCloseRef.current();

    if (activeContextMenu && activeContextMenu.id !== myId) {
      activeContextMenu.close();
    }
    activeContextMenu = { id: myId, close: closeSelf };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeSelf();
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && menuWrapperRef.current?.contains(target)) {
        return;
      }
      if (
        event.button === 0 &&
        target instanceof Element &&
        target.closest('[data-context-menu-trigger="true"]')
      ) {
        return;
      }
      closeSelf();
    };

    const handleScroll = (event: Event) => {
      const target = event.target;
      if (target instanceof Node && menuWrapperRef.current?.contains(target)) {
        return;
      }
      closeSelf();
    };

    const handleBlur = () => {
      closeSelf();
    };

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('blur', handleBlur);

    return () => {
      if (activeContextMenu?.id === myId) {
        activeContextMenu = null;
      }
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('blur', handleBlur);
    };
  }, [canRender]);

  if (!canRender) {
    return null;
  }

  const hasChips = chipItemsCount > 0;
  const topSections = hasChips ? sections.filter((section) => section.key === 'primary') : sections;
  const bottomSections = hasChips ? sections.filter((section) => section.key !== 'primary') : [];

  const renderMenu = (menuSections: GroupedMenuSection[], autoFocusFirst: boolean) => (
    <Menu
      aria-label={title ?? 'Контекстное меню'}
      autoFocus={autoFocusFirst ? 'first' : undefined}
      disabledKeys={disabledKeys}
      onClose={onClose}
      onAction={(key) => {
        const action = actionById.get(String(key));
        onClose();
        if (action && !action.disabled) {
          void action.onSelect();
        }
      }}
    >
      {menuSections.map((section, sectionIndex) => (
        <Fragment key={section.key}>
          {sectionIndex > 0 ? <Separator className="my-1" /> : null}
          <Menu.Section id={section.key}>
            {section.items.map((action) => {
              const Icon = action.icon;
              return (
                <Menu.Item
                  key={action.id}
                  id={action.id}
                  isDisabled={action.disabled}
                  textValue={action.label}
                  variant={action.variant === 'danger' ? 'danger' : 'default'}
                >
                  {Icon ? <Icon className="size-4 shrink-0" /> : null}
                  <div className="flex min-w-0 flex-1 flex-col">
                    <Label className="truncate">{action.label}</Label>
                    {action.description ? (
                      <span className="text-muted truncate text-[11px]">
                        {action.description}
                      </span>
                    ) : null}
                  </div>
                </Menu.Item>
              );
            })}
          </Menu.Section>
        </Fragment>
      ))}
    </Menu>
  );

  return createPortal(
    <div
      ref={menuWrapperRef}
      data-context-menu="true"
      className={cn(
        'fixed z-40 w-max min-w-[15rem] max-w-[min(21rem,calc(100vw-24px))] transition-opacity duration-100',
        coords.ready ? 'opacity-100' : 'opacity-0',
      )}
      style={{
        left: `${coords.left}px`,
        top: `${coords.top}px`,
      }}
      onContextMenu={(event) => event.preventDefault()}
    >
      <Surface
        variant="default"
        className="border-border bg-surface/98 overflow-hidden rounded-2xl border shadow-2xl backdrop-blur-md"
      >
        {title ? (
          <div className="border-border border-b px-3 py-2">
            <p className="text-foreground truncate text-xs font-medium">{title}</p>
            {subtitle ? (
              <p className="text-muted mt-0.5 truncate text-[11px]">{subtitle}</p>
            ) : null}
          </div>
        ) : null}

        <div className="max-h-[calc(100dvh-24px)] overflow-y-auto p-1">
          {topSections.length > 0 ? renderMenu(topSections, true) : null}

          {hasChips && chipGroup ? (
            <>
              {topSections.length > 0 ? <Separator className="my-1" /> : null}
              <div className="px-2 py-1.5" role="group" aria-label={chipGroup.label}>
                <p className="text-muted mb-1.5 text-[11px] font-medium">{chipGroup.label}</p>
                <div className="flex flex-wrap gap-1.5">
                  {chipGroup.items.map((chip) => {
                    const isInactiveDisabled = Boolean(chip.disabled && !chip.isActive);
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        disabled={chip.isActive || chip.disabled}
                        aria-pressed={chip.isActive}
                        className={cn(
                          'inline-flex rounded-full focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent',
                          chip.isActive
                            ? 'cursor-default'
                            : isInactiveDisabled
                              ? 'cursor-not-allowed opacity-50'
                              : 'cursor-pointer transition hover:brightness-95 active:scale-[0.97]',
                        )}
                        onClick={() => {
                          onClose();
                          if (!chip.isActive && !chip.disabled) {
                            void chip.onSelect();
                          }
                        }}
                      >
                        <Chip
                          className={cn(
                            chip.className,
                            chip.isActive && 'ring-1 ring-current/45 font-semibold',
                          )}
                          color={chip.color ?? 'default'}
                          size="sm"
                          variant="soft"
                        >
                          {chip.isActive ? <Check className="size-3 shrink-0" /> : null}
                          <Chip.Label>{chip.label}</Chip.Label>
                        </Chip>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : null}

          {bottomSections.length > 0 ? (
            <>
              {topSections.length > 0 || hasChips ? <Separator className="my-1" /> : null}
              {renderMenu(bottomSections, topSections.length === 0 && !hasChips)}
            </>
          ) : null}
        </div>
      </Surface>
    </div>,
    document.body,
  );
}
