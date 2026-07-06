'use client';

import { Resizable } from '@heroui-pro/react';
import { useIsMobile } from '@heroui/use-is-mobile';
import { useEffect, useState, type ReactNode } from 'react';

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
  const [slideIn, setSlideIn] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setSlideIn(false);
      return;
    }

    const frameId = requestAnimationFrame(() => setSlideIn(true));
    return () => cancelAnimationFrame(frameId);
  }, [isOpen]);

  const overlayClassName = `pointer-events-none fixed inset-0 z-40 h-full w-full overflow-hidden${
    isOpen ? '' : ' invisible'
  }`;

  const slideClassName = `h-full w-full transition-transform duration-150 ease-out motion-reduce:transition-none${
    slideIn ? ' translate-x-0' : ' translate-x-full'
  }`;

  if (isMobile) {
    return (
      <div className={overlayClassName}>
        <div className={slideClassName}>
          <div className={`${panelClassName(isOpen, false)} h-full w-full`}>{children}</div>
        </div>
      </div>
    );
  }

  return (
    <div className={overlayClassName}>
      <div className={slideClassName}>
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
    </div>
  );
}
