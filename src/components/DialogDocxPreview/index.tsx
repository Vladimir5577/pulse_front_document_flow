'use client';

import { Modal, Spinner } from '@heroui/react';
import { renderAsync } from 'docx-preview';
import { useEffect, useRef, useState } from 'react';
import { fetchAuthedBlob } from '@/lib/download';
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
};

export function DialogDocxPreview({
  filename,
  url,
  downloadUrl = url,
  isOpen,
  onOpenChange,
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
        // ponytail: HTML approximation of DOCX — convert to PDF on backend if layout fidelity matters
        await renderAsync(blob, bodyRef.current, styleRef.current ?? undefined, {
          inWrapper: true,
          breakPages: true,
          // иначе Word-разрывы страниц игнорируются → всё слипается в одну «ленту»
          ignoreLastRenderedPageBreak: false,
        });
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
  }, [accessToken, isOpen, url]);

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="top" className="max-sm:items-stretch max-sm:p-0">
        <Modal.Dialog className="max-sm:h-dvh max-sm:min-h-dvh max-sm:max-w-none max-sm:rounded-none max-sm:shadow-none sm:max-w-[min(96vw,1200px)]">
          <Modal.CloseTrigger />
          <Modal.Header className="gap-2 pe-10">
            <Modal.Heading className="min-w-0 truncate">{filename}</Modal.Heading>
            <HeaderButtons
              bodyRef={bodyRef}
              downloadUrl={downloadUrl}
              filename={filename}
              ready={ready}
              styleRef={styleRef}
            />
          </Modal.Header>
          <Modal.Body className="relative flex min-h-[240px] items-center justify-center max-sm:min-h-0 max-sm:flex-1 max-sm:items-stretch">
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
                'h-[80vh] w-full overflow-auto text-black max-sm:h-full max-sm:min-h-0 max-sm:flex-1',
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
