'use client';

import { Button, IconChevronLeft, IconChevronRight } from '@heroui/react';
import type { RefObject } from 'react';
import type { PanelImperativeHandle } from 'react-resizable-panels';

type DocumentDetailPanelToggleProps = {
  isCollapsed: boolean;
  panelRef: RefObject<PanelImperativeHandle | null>;
  className?: string;
};

export function DocumentDetailPanelToggle({
  isCollapsed,
  panelRef,
  className,
}: DocumentDetailPanelToggleProps) {
  const label = isCollapsed ? 'Показать панель документа' : 'Скрыть панель документа';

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
