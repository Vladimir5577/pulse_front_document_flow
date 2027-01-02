'use client';

import { ChevronLeft, ChevronRight } from '@gravity-ui/icons';
import { Button, Modal } from '@heroui/react';
import { useCallback, useRef, useState, type ReactNode } from 'react';

import { PreviewHeaderActions } from '@/components/PreviewHeaderActions';
import { cn } from '@/lib/utils';

export type PreviewBodyProps = {
  filename: string;
  url?: string;
  blob?: Blob;
  isOpen: boolean;
  onPrintReady: (fn: (() => void) | null) => void;
};

export function usePreviewPrint() {
  const printFnRef = useRef<(() => void) | null>(null);
  const [canPrint, setCanPrint] = useState(false);
  const onPrintReady = useCallback((fn: (() => void) | null) => {
    printFnRef.current = fn;
    setCanPrint(fn !== null);
  }, []);
  const onPrint = useCallback(() => {
    printFnRef.current?.();
  }, []);
  return { canPrint, onPrint, onPrintReady };
}

export type PreviewNavigationProps = {
  currentIndex: number;
  totalCount: number;
  onPrev: () => void;
  onNext: () => void;
};

type PreviewModalShellProps = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  filename: string;
  downloadUrl?: string;
  blob?: Blob;
  heading?: ReactNode;
  actions?: ReactNode;
  actionsAlign?: 'start' | 'end';
  hideDownload?: boolean;
  hidePrint?: boolean;
  isPrintDisabled: boolean;
  onPrint: () => void;
  onSaveToPersonal?: () => void | Promise<unknown>;
  dialogHeightClass?: string;
  dialogMaxWidthClass?: string;
  bodyClassName?: string;
  navigation?: PreviewNavigationProps | null;
  headerActionsKey?: string | number;
  children: ReactNode;
};

const DESKTOP_NAV_BUTTON_CLASS =
  'size-11 rounded-full border border-border/60 bg-overlay/95 text-overlay-foreground shadow-overlay backdrop-blur-md hover:bg-overlay disabled:opacity-35';

export function PreviewModalShell({
  isOpen,
  onOpenChange,
  filename,
  downloadUrl,
  blob,
  heading,
  actions,
  actionsAlign,
  hideDownload,
  hidePrint,
  isPrintDisabled,
  onPrint,
  onSaveToPersonal,
  dialogHeightClass = 'h-[80dvh]',
  dialogMaxWidthClass,
  bodyClassName,
  navigation = null,
  headerActionsKey,
  children,
}: PreviewModalShellProps) {
  const hasNavigation = navigation !== null && navigation.totalCount > 1;
  const canPrev = hasNavigation && navigation.currentIndex > 0;
  const canNext = hasNavigation && navigation.currentIndex < navigation.totalCount - 1;
  const counterText = hasNavigation
    ? `${navigation.currentIndex + 1} / ${navigation.totalCount}`
    : null;

  const dialog = (
    <Modal.Dialog
      className={cn(
        'flex max-h-full min-w-0 flex-col max-sm:h-dvh max-sm:min-h-dvh max-sm:max-w-none max-sm:rounded-none max-sm:shadow-none',
        dialogHeightClass,
        dialogMaxWidthClass ??
          (hasNavigation
            ? 'sm:max-w-[min(calc(100vw-8.5rem),1200px)]'
            : 'sm:max-w-[min(96vw,1200px)]'),
      )}
    >
      <Modal.Header className="gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <Modal.Heading className={heading ? 'min-w-0 flex-1' : 'min-w-0 flex-1 truncate'}>
            {heading ?? filename}
          </Modal.Heading>
          <div className="flex shrink-0 items-center gap-2">
            {counterText ? (
              <span className="text-muted bg-default/60 hidden h-6 shrink-0 items-center rounded-full px-2.5 text-sm font-medium tabular-nums sm:inline-flex">
                {counterText}
              </span>
            ) : null}
            <Modal.CloseTrigger className="static inset-auto shrink-0" />
          </div>
        </div>
        <PreviewHeaderActions
          key={headerActionsKey}
          actions={actions}
          actionsAlign={actionsAlign}
          blob={blob}
          downloadUrl={downloadUrl}
          filename={filename}
          hideDownload={hideDownload}
          hidePrint={hidePrint}
          isPrintDisabled={isPrintDisabled}
          onPrint={onPrint}
          onSaveToPersonal={onSaveToPersonal}
        />
      </Modal.Header>

      {hasNavigation ? (
        <div className="border-border/60 mt-2 flex shrink-0 items-center justify-between gap-2 border-t pt-2 sm:hidden">
          <Button
            aria-label="Предыдущий файл"
            isDisabled={!canPrev}
            size="sm"
            variant="outline"
            onPress={navigation.onPrev}
          >
            <ChevronLeft className="size-4" />
            Назад
          </Button>
          <span className="text-muted text-sm font-medium tabular-nums">{counterText}</span>
          <Button
            aria-label="Следующий файл"
            isDisabled={!canNext}
            size="sm"
            variant="outline"
            onPress={navigation.onNext}
          >
            Вперёд
            <ChevronRight className="size-4" />
          </Button>
        </div>
      ) : null}

      <Modal.Body className={cn('mt-2 flex min-h-0 flex-1 flex-col', bodyClassName)}>
        {children}
      </Modal.Body>
    </Modal.Dialog>
  );

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container
        placement="top"
        className={cn(
          'max-sm:items-stretch max-sm:p-0',
          hasNavigation && 'sm:w-full sm:px-4 sm:py-10 md:px-6',
        )}
      >
        {hasNavigation ? (
          <div className="pointer-events-none flex h-full max-h-full w-full items-stretch justify-center sm:h-auto sm:items-center sm:gap-3 md:gap-4">
            <span
              className={cn(
                'pointer-events-auto hidden shrink-0 rounded-full sm:inline-flex',
                !canPrev && 'cursor-not-allowed',
              )}
            >
              <Button
                isIconOnly
                aria-label="Предыдущий файл"
                className={DESKTOP_NAV_BUTTON_CLASS}
                isDisabled={!canPrev}
                size="lg"
                variant="secondary"
                onPress={navigation.onPrev}
              >
                <ChevronLeft className="size-5" />
              </Button>
            </span>
            {dialog}
            <span
              className={cn(
                'pointer-events-auto hidden shrink-0 rounded-full sm:inline-flex',
                !canNext && 'cursor-not-allowed',
              )}
            >
              <Button
                isIconOnly
                aria-label="Следующий файл"
                className={DESKTOP_NAV_BUTTON_CLASS}
                isDisabled={!canNext}
                size="lg"
                variant="secondary"
                onPress={navigation.onNext}
              >
                <ChevronRight className="size-5" />
              </Button>
            </span>
          </div>
        ) : (
          dialog
        )}
      </Modal.Container>
    </Modal.Backdrop>
  );
}
