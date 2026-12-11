'use client';

import { Label, Menu, Separator, Surface } from '@heroui/react';
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '@/lib/utils';

import type { DocumentContextMenuAction, DocumentContextMenuSection } from './prototypeTypes';

const VIEWPORT_PADDING = 12;
const SECTION_ORDER: readonly DocumentContextMenuSection[] = [
  'primary',
  'domain',
  'secondary',
  'danger',
];

type DocumentRowContextMenuProps = {
  isOpen: boolean;
  position: { x: number; y: number } | null;
  title?: string;
  actions: DocumentContextMenuAction[];
  onClose: () => void;
};

export function DocumentRowContextMenu({
  isOpen,
  position,
  title,
  actions,
  onClose,
}: DocumentRowContextMenuProps) {
  const [mounted, setMounted] = useState(false);
  const menuWrapperRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ left: number; top: number; ready: boolean }>({
    left: 0,
    top: 0,
    ready: false,
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  const sections = useMemo(() => {
    const grouped = new Map<DocumentContextMenuSection, DocumentContextMenuAction[]>();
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
    const map = new Map<string, DocumentContextMenuAction>();
    for (const action of actions) {
      map.set(action.id, action);
    }
    return map;
  }, [actions]);

  const disabledKeys = useMemo(
    () => new Set(actions.filter((action) => action.disabled).map((action) => action.id)),
    [actions],
  );

  useLayoutEffect(() => {
    if (!isOpen || !position || !menuWrapperRef.current) {
      setCoords((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }

    const rect = menuWrapperRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const left = Math.min(
      Math.max(VIEWPORT_PADDING, position.x),
      Math.max(VIEWPORT_PADDING, vw - rect.width - VIEWPORT_PADDING),
    );
    const top = Math.min(
      Math.max(VIEWPORT_PADDING, position.y),
      Math.max(VIEWPORT_PADDING, vh - rect.height - VIEWPORT_PADDING),
    );

    setCoords({ left: Math.round(left), top: Math.round(top), ready: true });
  }, [actions.length, isOpen, position]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && menuWrapperRef.current?.contains(target)) {
        return;
      }
      onClose();
    };

    const handleScroll = (event: Event) => {
      const target = event.target;
      if (target instanceof Node && menuWrapperRef.current?.contains(target)) {
        return;
      }
      onClose();
    };

    const handleBlur = () => {
      onClose();
    };

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('blur', handleBlur);
    };
  }, [isOpen, onClose]);

  if (!mounted || !isOpen || !position || actions.length === 0) {
    return null;
  }

  return createPortal(
    <div
      ref={menuWrapperRef}
      data-documents-flow-context-menu="true"
      className={cn(
        'fixed z-40 w-[min(19rem,calc(100vw-24px))] transition-opacity duration-100',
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
            <p className="text-muted truncate text-xs font-medium">{title}</p>
          </div>
        ) : null}

        <div className="max-h-[min(75vh,28rem)] overflow-y-auto p-1">
          <Menu
            aria-label={title ?? 'Контекстное меню документа'}
            autoFocus="first"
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
            {sections.map((section, sectionIndex) => (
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
        </div>
      </Surface>
    </div>,
    document.body,
  );
}
