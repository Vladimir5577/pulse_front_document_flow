'use client';

import { Button, IconChevronLeft, IconChevronRight } from '@heroui/react';
import type { RefObject } from 'react';
import type { PanelImperativeHandle } from 'react-resizable-panels';

type DocumentDetailPanelToggleProps = {
  isCollapsed: boolean;
  panelRef: RefObject<PanelImperativeHandle | null>;
  className?: string;
  expandLabel?: string;
  collapseLabel?: string;
};

export function DocumentDetailPanelToggle({
  isCollapsed,
  panelRef,
  className,
  expandLabel = 'Показать панель документа',
  collapseLabel = 'Скрыть панель документа',
}: DocumentDetailPanelToggleProps) {
  const label = isCollapsed ? expandLabel : collapseLabel;

  return (
    <Button
      isIconOnly
      aria-label={label}
      className={className}
      size="sm"
      type="button"
      variant="ghost"
      onPress={() => {
        const panel = panelRef.current;
        if (!panel) return;
        if (panel.isCollapsed()) panel.expand();
        else panel.collapse();
      }}
    >
      {isCollapsed ? (
        <IconChevronLeft className="size-4" />
      ) : (
        <IconChevronRight className="size-4" />
      )}
    </Button>
  );
}
