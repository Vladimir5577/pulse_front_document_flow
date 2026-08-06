'use client';

import { Xmark } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { Sheet } from '@heroui-pro/react';
import type { ReactNode } from 'react';

/** Узкая панель: в формах модуля четыре-пять полей, шире незачем. */
const DEFAULT_CONTENT_CLASS = 'h-full w-screen max-w-none lg:w-[40vw] lg:max-w-[560px]';

type InventorySheetProps = {
  isOpen: boolean;
  title: string;
  children: ReactNode;
  /** Подпись над кнопками — чем обернётся сохранение. */
  hint?: ReactNode;
  submitLabel?: string;
  canSubmit?: boolean;
  isSubmitting?: boolean;
  /** Ширина панели; шире нужна только форме позиции с двумя колонками. */
  contentClassName?: string;
  onOpenChange: (open: boolean) => void;
  /** Без обработчика панель считается просмотром: внизу останется одна «Закрыть». */
  onSubmit?: () => void;
};

/**
 * Панель, выезжающая справа — как создание документа в документообороте.
 *
 * `isDismissable={false}` намеренно: клик мимо панели не должен стирать наполовину
 * заполненную форму, закрытие только крестиком или кнопкой.
 */
export function InventorySheet({
  isOpen,
  title,
  children,
  hint,
  submitLabel = 'Сохранить',
  canSubmit = true,
  isSubmitting = false,
  contentClassName = DEFAULT_CONTENT_CLASS,
  onOpenChange,
  onSubmit,
}: InventorySheetProps) {
  const isForm = onSubmit !== undefined;

  return (
    <Sheet
      isDismissable={false}
      isOpen={isOpen}
      placement="right"
      onOpenChange={onOpenChange}
    >
      <Sheet.Backdrop variant="blur">
        <Sheet.Content className={contentClassName}>
          <Sheet.Dialog className="flex h-full min-h-0 flex-col">
            <Sheet.Header className="border-separator shrink-0 border-b px-4 py-4 sm:px-6">
              <div className="flex w-full flex-nowrap items-center gap-2">
                <Button
                  isIconOnly
                  aria-label="Закрыть"
                  className="shrink-0"
                  isDisabled={isSubmitting}
                  variant="ghost"
                  onPress={() => onOpenChange(false)}
                >
                  <Xmark className="size-4" />
                </Button>
                <Sheet.Heading className="m-0 w-auto min-w-0 flex-1 truncate text-left text-base leading-snug font-semibold">
                  {title}
                </Sheet.Heading>
              </div>
            </Sheet.Header>

            <Sheet.Body className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              {children}
            </Sheet.Body>

            <Sheet.Footer className="border-separator flex shrink-0 flex-col gap-4 border-t px-4 py-4 sm:px-6">
              {hint ? <p className="text-muted text-left text-xs">{hint}</p> : null}
              <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end">
                <Button
                  className="w-full sm:w-auto"
                  isDisabled={isSubmitting}
                  type="button"
                  variant={isForm ? 'tertiary' : 'secondary'}
                  onPress={() => onOpenChange(false)}
                >
                  {isForm ? 'Отмена' : 'Закрыть'}
                </Button>
                {isForm ? (
                  <Button
                    className="w-full sm:w-auto"
                    isDisabled={!canSubmit || isSubmitting}
                    type="button"
                    variant="primary"
                    onPress={onSubmit}
                  >
                    {isSubmitting ? <Spinner size="sm" color="current" /> : null}
                    {submitLabel}
                  </Button>
                ) : null}
              </div>
            </Sheet.Footer>
          </Sheet.Dialog>
        </Sheet.Content>
      </Sheet.Backdrop>
    </Sheet>
  );
}
