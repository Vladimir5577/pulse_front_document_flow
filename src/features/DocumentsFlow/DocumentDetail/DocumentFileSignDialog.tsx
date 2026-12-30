'use client';

import { ArrowDownToLine } from '@gravity-ui/icons';
import { Button, Input, Label, Modal, Spinner, TextField } from '@heroui/react';
import type { PDFPageProxy, RenderTask } from 'pdfjs-dist';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react';

import { signedAttachmentPath } from '@/features/DocumentsFlow/documentAttachmentUtils';
import { downloadAuthedFile, fetchAuthedBlob } from '@/lib/download';
import {
  confirmAttachmentSignPassword,
  fetchAttachmentSignatures,
  signAttachment,
} from '@/redux/documentsFlow/documentsFlowThunkAttachments';
import { useAppDispatch } from '@/redux/hooks';
import type { DocumentFileSignatureDto } from '@/types/features/documentsFlow';

import { formatDateTime } from './documentDetailUtils';

type DocumentFileSignDialogProps = {
  documentId: number;
  fileId: number;
  filename: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
};

// Пропорции штампа совпадают с DocumentFileSignatureService (STAMP_WIDTH_SHARE / STAMP_RATIO).
const STAMP_WIDTH_SHARE = 0.36;
const STAMP_RATIO = 0.36;
const STAMP_RADIUS_PER_WIDTH = 2.5 / 76;

function stampBoxOnCanvas(canvas: HTMLCanvasElement, clientX: number, clientY: number) {
  const rect = canvas.getBoundingClientRect();
  const width = Math.min(rect.width, rect.height) * STAMP_WIDTH_SHARE;
  const height = width * STAMP_RATIO;
  const left = Math.max(0, Math.min(clientX - rect.left - width / 2, rect.width - width));
  const top = Math.max(0, Math.min(clientY - rect.top - height / 2, rect.height - height));
  return {
    rect,
    left,
    top,
    width,
    height,
    x: rect.width > 0 ? (left + width / 2) / rect.width : 0.5,
    y: rect.height > 0 ? (top + height / 2) / rect.height : 0.5,
  };
}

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
  const dispatch = useAppDispatch();
  const [pagesEl, setPagesEl] = useState<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const [signatures, setSignatures] = useState<DocumentFileSignatureDto[]>([]);
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState('');
  const [passwordOk, setPasswordOk] = useState(false);
  const [checking, setChecking] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (isOpen) return;
    setPassword('');
    setPasswordOk(false);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !passwordOk) return;
    void dispatch(fetchAttachmentSignatures(documentId, fileId)).then(
      setSignatures,
      () => undefined,
    );
  }, [dispatch, documentId, fileId, isOpen, passwordOk]);

  useEffect(() => {
    if (!isOpen || !passwordOk || !pagesEl) return;

    const controller = new AbortController();
    const { signal } = controller;
    const active = new Map<Element, RenderTask>();
    let observer: IntersectionObserver | undefined;
    let destroy: (() => Promise<void>) | undefined;
    setLoading(true);
    setFailed(false);

    void (async () => {
      const pdfjs = await import('pdfjs-dist');
      if (signal.aborted) return;
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url,
      ).toString();

      const blob = await fetchAuthedBlob(signedAttachmentPath(documentId, fileId, true), signal);
      const data = await blob.arrayBuffer();
      if (signal.aborted) return;
      const task = pdfjs.getDocument({ data: new Uint8Array(data) });
      destroy = () => task.destroy();
      const pdf = await task.promise;
      const hostWidth = pagesEl.parentElement?.clientWidth ?? pagesEl.clientWidth;
      const cssWidth = Math.min(794, Math.max(280, hostWidth - 64));
      const ratio = window.devicePixelRatio || 1;
      const pages = new Map<Element, PDFPageProxy>();

      for (let n = 1; n <= pdf.numPages; n++) {
        const page = await pdf.getPage(n);
        if (signal.aborted) return;
        const base = page.getViewport({ scale: 1 });
        const slot = document.createElement('div');
        slot.style.width = `${cssWidth}px`;
        slot.style.height = `${cssWidth * base.height / base.width}px`;
        slot.className = 'shrink-0 bg-white shadow-[0_0_10px_rgba(0,0,0,0.5)]';
        pages.set(slot, page);
      }

      observer = new IntersectionObserver((entries) => {
        if (signal.aborted) return;
        for (const { target, isIntersecting } of entries) {
          const page = pages.get(target);
          if (!page) continue;
          if (!isIntersecting) {
            active.get(target)?.cancel();
            active.delete(target);
            target.replaceChildren();
            page.cleanup();
            continue;
          }
          if (target.firstChild || active.has(target)) continue;
          const viewport = page.getViewport({
            scale: cssWidth * ratio / page.getViewport({ scale: 1 }).width,
          });
          const canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          canvas.className = 'block h-full w-full cursor-crosshair';
          canvas.dataset.page = String(page.pageNumber);
          const render = page.render({ canvas, viewport });
          active.set(target, render);
          void render.promise.then(() => {
            if (signal.aborted || active.get(target) !== render) return;
            active.delete(target);
            target.replaceChildren(canvas);
            setLoading(false);
          }, () => {
            if (signal.aborted || active.get(target) !== render) return;
            active.delete(target);
            setFailed(true);
            setLoading(false);
          });
        }
      }, { root: stageRef.current?.parentElement, rootMargin: '600px 0px' });
      pagesEl.replaceChildren(...pages.keys());
      for (const slot of pages.keys()) observer.observe(slot);
    })().catch(() => {
      if (signal.aborted) return;
      setFailed(true);
      setLoading(false);
    });

    return () => {
      controller.abort();
      observer?.disconnect();
      for (const render of active.values()) render.cancel();
      for (const slot of pagesEl.children) slot.replaceChildren();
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
      await dispatch(confirmAttachmentSignPassword(documentId, fileId, password));
      setPasswordOk(true);
    } catch {
      // apiFetch показывает toast
    } finally {
      setChecking(false);
    }
  };

  const hidePreview = useCallback(() => {
    const el = previewRef.current;
    if (el) el.style.display = 'none';
  }, []);

  useEffect(() => {
    if (!isOpen || !passwordOk || busy || loading) hidePreview();
  }, [busy, hidePreview, isOpen, loading, passwordOk]);

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || busy || loading || !passwordOk) {
      hidePreview();
      return;
    }
    const canvas = (event.target as HTMLElement).closest('canvas');
    const stage = stageRef.current;
    const preview = previewRef.current;
    if (!canvas || !stage || !preview) {
      hidePreview();
      return;
    }
    const stageRect = stage.getBoundingClientRect();
    const box = stampBoxOnCanvas(canvas, event.clientX, event.clientY);
    const x = box.rect.left - stageRect.left + box.left;
    const y = box.rect.top - stageRect.top + box.top;

    preview.style.display = 'flex';
    preview.style.width = `${box.width}px`;
    preview.style.height = `${box.height}px`;
    preview.style.borderRadius = `${box.width * STAMP_RADIUS_PER_WIDTH}px`;
    preview.style.fontSize = `${Math.max(10, box.width * 0.052)}px`;
    preview.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };

  const handlePageClick = (event: MouseEvent<HTMLDivElement>) => {
    const canvas = (event.target as HTMLElement).closest('canvas');
    if (!canvas || busy || loading || !passwordOk) return;
    hidePreview();
    const { x, y } = stampBoxOnCanvas(canvas, event.clientX, event.clientY);
    void run(() =>
      dispatch(
        signAttachment(documentId, fileId, {
          page: Number(canvas.dataset.page),
          x,
          y,
          password,
        }),
      ),
    );
  };

  const handleDownloadSigned = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      await downloadAuthedFile(signedAttachmentPath(documentId, fileId), filename);
    } catch {
      // файл не собрался — кнопку просто возвращаем
    } finally {
      setDownloading(false);
    }
  };

  const mine = signatures.some((s) => s.isMine);

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container
        placement={passwordOk ? 'top' : 'auto'}
        className={passwordOk ? 'max-sm:items-stretch max-sm:p-0' : 'max-sm:justify-end max-sm:p-0'}
      >
        <Modal.Dialog
          className={
            passwordOk
              ? 'flex h-[80dvh] max-h-full flex-col max-sm:h-dvh max-sm:min-h-dvh max-sm:max-w-none max-sm:rounded-none max-sm:shadow-none sm:max-w-[min(96vw,1200px)]'
              : 'w-full max-sm:rounded-t-2xl max-sm:rounded-b-none max-sm:pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:max-w-md'
          }
        >
          <Modal.CloseTrigger />
          {passwordOk ? (
            <>
              <Modal.Header className="shrink-0 gap-2 pe-10">
                <Modal.Heading className="min-w-0 truncate">{filename}</Modal.Heading>
                <div className="flex items-center gap-1">
                  <Button
                    isDisabled={busy || downloading}
                    size="sm"
                    variant="outline"
                    onPress={() => void handleDownloadSigned()}
                  >
                    {downloading ? (
                      <Spinner color="current" size="sm" />
                    ) : (
                      <ArrowDownToLine className="size-4" />
                    )}
                    Скачать с подписями
                  </Button>
                </div>
              </Modal.Header>
              <Modal.Body className="relative flex min-h-0 flex-1 flex-col items-stretch gap-2 !overflow-hidden">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <p className="text-muted text-xs">
                    {mine
                      ? 'Нажмите на страницу, чтобы перенести свой штамп.'
                      : 'Нажмите на страницу, где поставить штамп «Подписано».'}
                  </p>
                  {signatures.length > 0 ? (
                    <ul className="flex gap-2 overflow-x-auto">
                      {signatures.map((s) => (
                        <li
                          key={s.id}
                          className="border-border bg-background shrink-0 rounded-full border px-2.5 py-0.5 text-xs"
                        >
                          <span className="font-medium">{s.user?.fullName ?? '—'}</span>
                          <span className="text-muted">
                            {' '}
                            · стр. {s.page} · {formatDateTime(s.createdAt)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
                {failed ? <p className="text-muted text-sm">Не удалось загрузить PDF</p> : null}
                <div className="relative min-h-0 flex-1">
                  <div
                    className="absolute inset-0 overflow-auto bg-[#808080]"
                    onPointerLeave={hidePreview}
                    onPointerMove={handlePointerMove}
                    onScroll={hidePreview}
                  >
                    <div className="relative" ref={stageRef}>
                      <div
                        className="flex flex-col items-center gap-8 px-8 py-8"
                        ref={setPagesEl}
                        onClick={handlePageClick}
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute top-0 left-0 hidden items-center justify-center border-2 border-dashed border-[#1543A0]/75 bg-[#1543A0]/5 select-none"
                        ref={previewRef}
                      >
                        <span className="font-bold tracking-wide text-[#1543A0]/40 uppercase">
                          ПОДПИСАНО
                        </span>
                      </div>
                    </div>
                  </div>
                  {loading || busy ? (
                    <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/20">
                      <Spinner color="accent" size="lg" />
                    </div>
                  ) : null}
                </div>
              </Modal.Body>
            </>
          ) : (
            <form className="flex flex-col" onSubmit={(event) => void handleConfirmPassword(event)}>
              <Modal.Header className="pe-12">
                <Modal.Heading>Подтверждение подписи</Modal.Heading>
              </Modal.Header>
              <Modal.Body className="flex flex-col gap-4">
                <p className="text-foreground truncate text-sm font-medium">{filename}</p>
                <p className="text-muted text-sm">
                  Введите пароль учётной записи. После этого откроется документ, и штамп можно поставить нажатием на страницу.
                </p>
                <TextField className="w-full" name="sign-password" isRequired>
                  <Label>Пароль</Label>
                  <Input
                    autoFocus
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    variant="secondary"
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </TextField>
              </Modal.Body>
              <Modal.Footer className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                <Button
                  className="w-full sm:w-auto"
                  isDisabled={checking}
                  type="button"
                  variant="tertiary"
                  onPress={() => onOpenChange(false)}
                >
                  Отмена
                </Button>
                <Button
                  className="w-full sm:w-auto"
                  isDisabled={checking || password === ''}
                  type="submit"
                  variant="primary"
                >
                  {checking ? <Spinner color="current" size="sm" /> : 'Продолжить'}
                </Button>
              </Modal.Footer>
            </form>
          )}
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
