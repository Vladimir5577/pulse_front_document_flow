'use client';

import { Check } from '@gravity-ui/icons';
import { Chip, Label, Menu, Separator, Surface } from '@heroui/react';
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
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
  ContextMenuChipGroup,
} from './types';

const VIEWPORT_PADDING = 12;
const ANCHOR_GAP = 6;
const SECTION_ORDER: readonly ContextMenuSection[] = ['primary', 'domain', 'secondary', 'danger'];

/** Гарантирует, что одновременно на экране открыто не более одного ContextMenu. */
let activeContextMenu: { id: symbol; close: () => void } | null = null;

type GroupedMenuSection = {
  key: ContextMenuSection;
  items: ContextMenuAction[];
};

type ContextMenuProps = {
  isOpen: boolean;
  position?: { x: number; y: number } | null;
  anchorRect?: ContextMenuAnchorRect | null;
  title?: string;
  subtitle?: string;
  actions: ContextMenuAction[];
  chipGroup?: ContextMenuChipGroup | null;
  onClose: () => void;
};

function clampCoord(preferred: number, fallback: number, size: number, limit: number): number {
  if (preferred >= VIEWPORT_PADDING && preferred + size <= limit - VIEWPORT_PADDING) {
    return Math.round(preferred);
  }
  if (fallback >= VIEWPORT_PADDING && fallback + size <= limit - VIEWPORT_PADDING) {
    return Math.round(fallback);
  }
  return Math.round(Math.max(VIEWPORT_PADDING, Math.min(preferred, limit - size - VIEWPORT_PADDING)));
}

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
  const [coords, setCoords] = useState({ left: 0, top: 0, ready: false });

  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    setMounted(true);
  }, []);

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

    const rect = el.getBoundingClientRect();
    const vw = Math.min(window.innerWidth, document.documentElement.clientWidth || window.innerWidth);
    const vh = Math.min(window.innerHeight, document.documentElement.clientHeight || window.innerHeight);

    const nextLeft = anchorRect
      ? clampCoord(anchorRect.right - rect.width, anchorRect.left, rect.width, vw)
      : clampCoord(position!.x, position!.x - rect.width, rect.width, vw);
    const nextTop = anchorRect
      ? clampCoord(anchorRect.bottom + ANCHOR_GAP, anchorRect.top - ANCHOR_GAP - rect.height, rect.height, vh)
      : clampCoord(position!.y, position!.y - rect.height, rect.height, vh);

    setCoords((prev) =>
      prev.ready && prev.left === nextLeft && prev.top === nextTop
        ? prev
        : { left: nextLeft, top: nextTop, ready: true },
    );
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
      if (target instanceof Node && menuWrapperRef.current?.contains(target)) return;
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
      if (event.target instanceof Node && menuWrapperRef.current?.contains(event.target)) return;
      closeSelf();
    };

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('blur', closeSelf);

    return () => {
      if (activeContextMenu?.id === myId) activeContextMenu = null;
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('blur', closeSelf);
    };
  }, [canRender]);

  if (!canRender) {
    return null;
  }

  const sections: GroupedMenuSection[] = SECTION_ORDER.map((key) => ({
    key,
    items: actions.filter((action) => (action.section ?? 'primary') === key),
  })).filter((group) => group.items.length > 0);
  const disabledKeys = new Set(actions.filter((action) => action.disabled).map((action) => action.id));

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
        const action = actions.find((item) => item.id === String(key));
        onClose();
        if (action && !action.disabled) void action.onSelect();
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
                      <span className="text-muted truncate text-2xs">{action.description}</span>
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
      style={{ left: `${coords.left}px`, top: `${coords.top}px` }}
      onContextMenu={(event) => event.preventDefault()}
    >
      <Surface
        variant="default"
        className="border-border bg-overlay text-overlay-foreground overflow-hidden rounded-2xl border shadow-overlay backdrop-blur-md"
      >
        {title ? (
          <div className="border-border border-b px-3 py-2">
            <p className="text-foreground truncate text-xs font-medium">{title}</p>
            {subtitle ? <p className="text-muted mt-0.5 truncate text-2xs">{subtitle}</p> : null}
          </div>
        ) : null}

        <div className="max-h-[calc(100dvh-24px)] overflow-y-auto p-1">
          {topSections.length > 0 ? renderMenu(topSections, true) : null}

          {hasChips && chipGroup ? (
            <>
              {topSections.length > 0 ? <Separator className="my-1" /> : null}
              <div className="px-2 py-1.5" role="group" aria-label={chipGroup.label}>
                <p className="text-muted mb-1.5 text-2xs font-medium">{chipGroup.label}</p>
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
                          'inline-flex rounded-full focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus',
                          chip.isActive
                            ? 'cursor-default'
                            : isInactiveDisabled
                              ? 'cursor-not-allowed opacity-50'
                              : 'cursor-pointer transition hover:brightness-95 active:scale-[0.97]',
                        )}
                        onClick={() => {
                          onClose();
                          if (!chip.isActive && !chip.disabled) void chip.onSelect();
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
