'use client';

import { Modal, Spinner } from '@heroui/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { fetchAuthedBlob } from '@/lib/download';
import { isOleCompound } from '@/lib/parsers/oleCfb';
import { parseDocHtml } from '@/lib/parsers/parseDoc';
import { useAppSelector } from '@/redux/hooks';
import { HeaderButtons } from './HeaderButtons';

type DialogDocxPreviewProps = {
  filename: string;
  /** JWT-защищённый URL для просмотра (inline). */
  url: string;
  /** JWT-защищённый URL для скачивания; по умолчанию = `url`. */
  downloadUrl?: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  heading?: ReactNode;
  actions?: ReactNode;
};

export function DialogDocxPreview({
  filename,
  url,
  downloadUrl = url,
  isOpen,
  onOpenChange,
  heading,
  actions,
}: DialogDocxPreviewProps) {
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const styleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setFailed(false);
      setLoading(false);
      setReady(false);
      if (bodyRef.current) bodyRef.current.innerHTML = '';
      if (styleRef.current) styleRef.current.innerHTML = '';
      return;
    }

    if (!accessToken) {
      setFailed(true);
      setLoading(false);
      setReady(false);
      return;
    }

    let cancelled = false;

    setFailed(false);
    setLoading(true);
    setReady(false);

    void fetchAuthedBlob(url)
      .then(async (blob) => {
        if (cancelled || !bodyRef.current) return;
        bodyRef.current.innerHTML = '';
        if (styleRef.current) styleRef.current.innerHTML = '';
        const header = new Uint8Array(await blob.slice(0, 8).arrayBuffer());
        if (isOleCompound(header)) {
          bodyRef.current.innerHTML = await parseDocHtml(blob, filename);
        } else {
          // ponytail: HTML approximation of DOCX — convert to PDF on backend if layout fidelity matters
          // docx-preview (+ jszip) грузим только при открытии, а не в бандле каждого экрана с вложениями.
          const { renderAsync } = await import('docx-preview');
          if (cancelled || !bodyRef.current) return;
          await renderAsync(blob, bodyRef.current, styleRef.current ?? undefined, {
            inWrapper: true,
            breakPages: true,
            ignoreLastRenderedPageBreak: false,
          });
        }
        if (!cancelled) setReady(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, filename, isOpen, url]);

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="top" className="max-sm:items-stretch max-sm:p-0">
        <Modal.Dialog className="flex h-[80dvh] max-h-full flex-col max-sm:h-dvh max-sm:min-h-dvh max-sm:max-w-none max-sm:rounded-none max-sm:shadow-none sm:max-w-[min(96vw,1200px)]">
          <Modal.CloseTrigger />
          <Modal.Header className="gap-2 pe-10">
            <Modal.Heading className={heading ? 'min-w-0 flex-1' : 'min-w-0 flex-1 truncate'}>{heading ?? filename}</Modal.Heading>
            <HeaderButtons
              actions={actions}
              bodyRef={bodyRef}
              downloadUrl={downloadUrl}
              filename={filename}
              ready={ready}
              styleRef={styleRef}
            />
          </Modal.Header>
          <Modal.Body className="relative flex min-h-0 flex-1 flex-col items-stretch !overflow-hidden">
            {loading ? (
              <div className="absolute inset-0 z-10 flex items-center justify-center">
                <Spinner color="accent" size="lg" />
              </div>
            ) : null}
            {failed ? (
              <p className="text-muted text-sm">Не удалось загрузить документ</p>
            ) : null}
            <div ref={styleRef} className="hidden" />
            <div
              ref={bodyRef}
              className={[
                // серый фон/поля страниц рисует сам docx-preview (.docx-wrapper)
                'min-h-0 w-full flex-1 overflow-auto text-black',
                loading || failed ? 'hidden' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            />
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
