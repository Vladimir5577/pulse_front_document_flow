'use client';

import { Xmark } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { Sheet } from '@heroui-pro/react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback } from 'react';

import IncomingDocumentView from '@/features/DocumentsFlow/IncomingDocumentView';
import OutgoingDocumentView from '@/features/DocumentsFlow/OutgoingDocumentView';

const DOC_SEARCH_PARAM = 'doc';
const SHEET_CONTENT_CLASS = 'h-full w-screen max-w-none lg:w-[70vw] lg:max-w-[70vw]';

function parseDocumentId(value: string | null): number | null {
  if (!value) return null;
  const id = Number.parseInt(value, 10);
  if (!Number.isFinite(id) || id <= 0) return null;
  return id;
}

type DocumentDetailSheetProps = {
  direction: 'incoming' | 'outgoing';
};

/**
 * Правая всплывающая панель просмотра документа. Открыта, пока в URL есть
 * ?doc=<id> — как карточка канбана открывается по ?task=<id>. Прямая ссылка
 * /document-in/[id] по-прежнему открывает полноэкранную страницу.
 */
export function DocumentDetailSheet({ direction }: DocumentDetailSheetProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const documentId = parseDocumentId(searchParams.get(DOC_SEARCH_PARAM));
  const isOpen = documentId != null;

  const handleClose = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    if (!params.has(DOC_SEARCH_PARAM)) return;
    params.delete(DOC_SEARCH_PARAM);
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [pathname, router, searchParams]);

  return (
    <Sheet
      isOpen={isOpen}
      placement="right"
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
    >
      <Sheet.Backdrop variant="blur">
        <Sheet.Content className={SHEET_CONTENT_CLASS}>
          <Sheet.Dialog className="flex h-full min-h-0 flex-col">
            <Sheet.Header className="shrink-0 border-b border-separator px-4 py-3 sm:px-6">
              <div className="flex w-full items-center gap-2">
                <Button
                  isIconOnly
                  aria-label="Закрыть"
                  className="shrink-0"
                  variant="ghost"
                  onPress={handleClose}
                >
                  <Xmark className="size-4" />
                </Button>
                <Sheet.Heading className="m-0 text-base font-semibold">Документ</Sheet.Heading>
              </div>
            </Sheet.Header>

            <Sheet.Body className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              {documentId != null ? (
                direction === 'incoming' ? (
                  <IncomingDocumentView key={documentId} id={documentId} variant="panel" />
                ) : (
                  <OutgoingDocumentView key={documentId} id={documentId} variant="panel" />
                )
              ) : null}
            </Sheet.Body>
          </Sheet.Dialog>
        </Sheet.Content>
      </Sheet.Backdrop>
    </Sheet>
  );
}
