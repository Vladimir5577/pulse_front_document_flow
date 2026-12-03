'use client';

import { Button, Input, Label, Modal, Spinner, TextField } from '@heroui/react';
import { useCallback, useEffect, useState, type FormEvent, type MouseEvent } from 'react';

import {
  confirmAttachmentSignPassword,
  fetchAttachmentSignatures,
  signAttachment,
  signedAttachmentPath,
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
  const [password, setPassword] = useState('');
  const [passwordOk, setPasswordOk] = useState(false);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (isOpen) return;
    setPassword('');
    setPasswordOk(false);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !passwordOk) return;
    void fetchAttachmentSignatures(documentId, fileId).then(
      setSignatures,
      () => undefined,
    );
  }, [documentId, fileId, isOpen, passwordOk]);

  useEffect(() => {
    if (!isOpen || !passwordOk || !pagesEl) return;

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
  }, [documentId, fileId, isOpen, pagesEl, passwordOk, version]);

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

  const handleConfirmPassword = async (event: FormEvent) => {
    event.preventDefault();
    if (!password || checking) return;
    setChecking(true);
    try {
      await confirmAttachmentSignPassword(documentId, fileId, password);
      setPasswordOk(true);
    } catch {
      // apiFetch показывает toast
    } finally {
      setChecking(false);
    }
  };

  const handlePageClick = (event: MouseEvent<HTMLDivElement>) => {
    const canvas = (event.target as HTMLElement).closest('canvas');
    if (!canvas || busy || loading || !passwordOk) return;
    const rect = canvas.getBoundingClientRect();
    void run(() =>
      signAttachment(documentId, fileId, {
        page: Number(canvas.dataset.page),
        x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
        y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
        password,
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
            {passwordOk ? (
              <>
                <p className="text-foreground text-sm font-bold">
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
              </>
            ) : (
              <form className="flex max-w-sm flex-col gap-3" onSubmit={(event) => void handleConfirmPassword(event)}>
                <p className="text-foreground text-sm">
                  Чтобы поставить штамп, введите пароль своей учётной записи.
                </p>
                <TextField className="w-full" name="sign-password" isRequired>
                  <Label>Пароль</Label>
                  <Input
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    variant="secondary"
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </TextField>
                <Button type="submit" isDisabled={checking || password === ''} variant="primary">
                  {checking ? <Spinner color="current" size="sm" /> : 'Продолжить'}
                </Button>
              </form>
            )}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
