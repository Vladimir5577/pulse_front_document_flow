'use client';

import { ChevronDown, ChevronLeft, ChevronRight, Sliders } from '@gravity-ui/icons';
import { Button, Chip, Surface } from '@heroui/react';
import { useEffect, useState } from 'react';

import { cn } from '@/lib/utils';

import { DOCUMENTS_FLOW_PROTOTYPE_VARIANTS } from './prototypeTypes';
import { useDocumentsFlowPrototypeVariant } from './useDocumentsFlowPrototypeVariant';

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (
    target.closest(
      'input, textarea, select, [contenteditable="true"], [contenteditable=""], [role="textbox"]',
    )
  ) {
    return true;
  }
  return false;
}

function hasBlockingOverlayOpen(target: EventTarget | null): boolean {
  if (target instanceof Element) {
    if (target.closest('[role="menu"], [role="dialog"], [role="listbox"]')) {
      return true;
    }
  }
  if (typeof document !== 'undefined') {
    return Boolean(
      document.querySelector(
        '[data-slot="modal-backdrop"], [data-documents-flow-context-menu="true"]',
      ),
    );
  }
  return false;
}

type PrototypeVariantSwitcherProps = {
  className?: string;
};

export function PrototypeVariantSwitcher({ className }: PrototypeVariantSwitcherProps) {
  const { variant, cycleVariant } = useDocumentsFlowPrototypeVariant();
  const [collapsed, setCollapsed] = useState(false);

  const currentMeta =
    DOCUMENTS_FLOW_PROTOTYPE_VARIANTS.find((item) => item.id === variant) ??
    DOCUMENTS_FLOW_PROTOTYPE_VARIANTS[0];

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      if (isEditableElement(event.target) || isEditableElement(document.activeElement)) return;
      if (hasBlockingOverlayOpen(event.target) || hasBlockingOverlayOpen(document.activeElement)) {
        return;
      }

      event.preventDefault();
      cycleVariant(event.key === 'ArrowLeft' ? -1 : 1);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cycleVariant]);

  return (
    <div
      className={cn(
        'pointer-events-none fixed bottom-3 left-1/2 z-30 -translate-x-1/2 px-2',
        className,
      )}
    >
      <Surface
        variant="default"
        className="border-border bg-surface/95 pointer-events-auto flex items-center gap-1.5 rounded-full border px-2 py-1 shadow-lg backdrop-blur-md"
      >
        {collapsed ? (
          <Button
            aria-label={`Развернуть переключатель прототипа (${currentMeta.label})`}
            className="h-7 gap-1.5 rounded-full px-2.5 text-xs font-medium"
            size="sm"
            variant="ghost"
            onPress={() => setCollapsed(false)}
          >
            <Sliders className="text-accent size-3.5 shrink-0" />
            <span>Вариант {variant}</span>
          </Button>
        ) : (
          <>
            <Button
              aria-label="Предыдущий вариант прототипа"
              className="size-7 min-w-7 rounded-full p-0"
              size="sm"
              variant="ghost"
              onPress={() => cycleVariant(-1)}
            >
              <ChevronLeft className="size-4" />
            </Button>

            <div className="flex max-w-[min(68vw,28rem)] items-center gap-1.5 px-1">
              <Chip className="shrink-0" color="accent" size="sm" variant="soft">
                Прототип UX
              </Chip>
              <span
                className="text-foreground truncate text-xs font-medium sm:text-sm"
                title={currentMeta.description}
              >
                {currentMeta.label}
              </span>
            </div>

            <Button
              aria-label="Следующий вариант прототипа"
              className="size-7 min-w-7 rounded-full p-0"
              size="sm"
              variant="ghost"
              onPress={() => cycleVariant(1)}
            >
              <ChevronRight className="size-4" />
            </Button>

            <Button
              aria-label="Свернуть переключатель прототипа"
              className="text-muted size-7 min-w-7 rounded-full p-0"
              size="sm"
              variant="ghost"
              onPress={() => setCollapsed(true)}
            >
              <ChevronDown className="size-3.5" />
            </Button>
          </>
        )}
      </Surface>
    </div>
  );
}
