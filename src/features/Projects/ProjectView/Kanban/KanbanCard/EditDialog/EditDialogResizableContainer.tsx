'use client';

import { Resizable } from '@heroui-pro/react/resizable';
import { useIsMobile } from '@/hooks/useIsMobile';
import type { ReactNode } from 'react';

type EditDialogShellProps = {
  isOpen: boolean;
  children: ReactNode;
};

function panelClassName(isOpen: boolean, withBorder: boolean) {
  return `projects-detail-panel border-separator bg-background flex min-h-0 flex-col overflow-hidden! shadow-sm${
    withBorder ? ' border-l' : ''
  }${isOpen ? ' pointer-events-auto' : ''}`;
}

export function EditDialogResizableContainer({ isOpen, children }: EditDialogShellProps) {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <div className="pointer-events-none fixed inset-0 z-40 h-full w-full overflow-hidden">
        <div className={`${panelClassName(isOpen, false)} h-full w-full`}>
          {children}
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-40 h-full w-full overflow-hidden">
      <Resizable
        autoSaveId="projects:kanban-card-edit"
        className="projects-resizable h-full w-full"
        orientation="horizontal"
      >
        <Resizable.Panel id="kanban-card-edit-spacer" className="pointer-events-none min-h-0">
          <div aria-hidden className="h-full w-full" />
        </Resizable.Panel>
        <Resizable.Handle
          aria-label="Изменить ширину панели"
          className={isOpen ? 'pointer-events-auto' : undefined}
          type="line"
          withIndicator
        />
        <Resizable.Panel
          id="kanban-card-edit"
          className={`${panelClassName(isOpen, true)} projects-detail-panel`}
          defaultSize="500px"
          maxSize="50vw"
          minSize="320px"
        >
          {children}
        </Resizable.Panel>
      </Resizable>
    </div>
  );
}
