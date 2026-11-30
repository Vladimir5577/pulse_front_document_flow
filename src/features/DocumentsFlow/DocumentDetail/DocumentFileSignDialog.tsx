'use client';

import { Button, Modal, Spinner } from '@heroui/react';
import { useCallback, useEffect, useState, type MouseEvent } from 'react';

import {
  fetchAttachmentSignatures,
  signAttachment,
  signedAttachmentPath,
  unsignAttachment,
} from '@/features/DocumentsFlow/documentAttachmentUtils';
import { downloadAuthedFile, fetchAuthedBlob } from '@/lib/download';
import type { DocumentFileSignatureDto } from '@/types/features/documentsFlow';

import { formatDateTime } from './documentDetailUtils';

type DocumentFileSignDialogProps = {
  documentId: number;
  fileId: number;
  filename: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Подпись PDF штампом: клик по странице ставит (или переносит) свой штамп.
 * Страницы — PDF со штампами с бэка, поэтому после каждой подписи он перерисовывается.
 */
export function DocumentFileSignDialog({
  documentId,
  fileId,
  filename,
  isOpen,
  onOpenChange,
}: DocumentFileSignDialogProps) {
  const [pagesEl, setPagesEl] = useState<HTMLDivElement | null>(null);
  const [signatures, setSignatures] = useState<DocumentFileSignatureDto[]>([]);
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    void fetchAttachmentSignatures(documentId, fileId).then(
      setSignatures,
      () => undefined,
    );
  }, [documentId, fileId, isOpen]);

  useEffect(() => {
    if (!isOpen || !pagesEl) return;

    let cancelled = false;
    let destroy: (() => Promise<void>) | null = null;
    setLoading(true);
    setFailed(false);

    void (async () => {
      // pdfjs трогает DOMMatrix при импорте — только в браузере.
      const pdfjs = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url,
      ).toString();

      const blob = await fetchAuthedBlob(
        signedAttachmentPath(documentId, fileId, true),
      );
      const task = pdfjs.getDocument({
        data: new Uint8Array(await blob.arrayBuffer()),
      });
      destroy = () => task.destroy();
      const pdf = await task.promise;

      const width = pagesEl.clientWidth;
      const ratio = window.devicePixelRatio || 1;
      const canvases: HTMLCanvasElement[] = [];
      for (let n = 1; n <= pdf.numPages; n++) {
        const page = await pdf.getPage(n);
        const viewport = page.getViewport({
          scale: (width / page.getViewport({ scale: 1 }).width) * ratio,
        });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.dataset.page = String(n);
        canvas.className = 'mb-3 block w-full cursor-crosshair bg-white shadow';
        await page.render({ canvas, viewport }).promise;
        if (cancelled) return;
        canvases.push(canvas);
      }
      pagesEl.replaceChildren(...canvases);
    })()
      .catch(() => {
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      void destroy?.();
    };
  }, [documentId, fileId, isOpen, pagesEl, version]);

  const run = useCallback(
    async (action: () => Promise<DocumentFileSignatureDto[]>) => {
      setBusy(true);
      try {
        setSignatures(await action());
        setVersion((v) => v + 1);
      } catch {
        // apiFetch показывает toast
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  const handlePageClick = (event: MouseEvent<HTMLDivElement>) => {
    const canvas = (event.target as HTMLElement).closest('canvas');
    if (!canvas || busy || loading) return;
    const rect = canvas.getBoundingClientRect();
    void run(() =>
      signAttachment(documentId, fileId, {
        page: Number(canvas.dataset.page),
        x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
        y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
      }),
    );
  };

  const mine = signatures.some((s) => s.isMine);

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container
        placement="top"
        className="max-sm:items-stretch max-sm:p-0"
      >
        <Modal.Dialog className="flex h-[90dvh] max-h-full flex-col max-sm:h-dvh max-sm:min-h-dvh max-sm:max-w-none max-sm:rounded-none sm:max-w-[min(96vw,1000px)]">
          <Modal.CloseTrigger />
          <Modal.Header className="flex-wrap gap-2 pe-10">
            <Modal.Heading className="min-w-0 flex-1 truncate">
              {filename}
            </Modal.Heading>
            {mine ? (
              <Button
                isDisabled={busy}
                size="sm"
                variant="ghost"
                onPress={() =>
                  void run(() => unsignAttachment(documentId, fileId))
                }
              >
                Убрать мою подпись
              </Button>
            ) : null}
            <Button
              isDisabled={busy}
              size="sm"
              variant="secondary"
              onPress={() =>
                void downloadAuthedFile(
                  signedAttachmentPath(documentId, fileId),
                  filename,
                ).catch(() => undefined)
              }
            >
              Скачать с подписями
            </Button>
          </Modal.Header>
          <Modal.Body className="flex min-h-0 flex-1 flex-col gap-3">
            <p className="text-muted text-sm">
              {mine
                ? 'Клик по странице перенесёт ваш штамп.'
                : 'Нажмите на место на странице, где поставить штамп «Подписано».'}
            </p>
            {signatures.length > 0 ? (
              <ul className="text-sm">
                {signatures.map((s) => (
                  <li key={s.id}>
                    {s.user?.fullName ?? '—'} · стр. {s.page} ·{' '}
                    {formatDateTime(s.createdAt)}
                  </li>
                ))}
              </ul>
            ) : null}
            {failed ? (
              <p className="text-muted text-sm">Не удалось загрузить PDF</p>
            ) : null}
            <div className="relative min-h-0 flex-1 overflow-auto">
              {loading || busy ? (
                <div className="bg-background/60 absolute inset-0 z-10 flex items-start justify-center pt-10">
                  <Spinner color="accent" size="lg" />
                </div>
              ) : null}
              <div ref={setPagesEl} onClick={handlePageClick} />
            </div>
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
