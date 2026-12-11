'use client';

import { Modal, Spinner } from '@heroui/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { fetchAuthedBlob } from '@/lib/download';
import { useAppSelector } from '@/redux/hooks';
import { HeaderButtons } from './HeaderButtons';

type DialogPdfPreviewProps = {
  filename: string;
  /** JWT-защищённый URL для просмотра (inline). Не нужен, если передан `blob`. */
  url?: string;
  /** Уже скачанный файл. Чат AI держит вложение в памяти, без URL. */
  blob?: Blob;
  /** JWT-защищённый URL для скачивания; по умолчанию = `url`. */
  downloadUrl?: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  heading?: ReactNode;
  actions?: ReactNode;
  onSaveToPersonal?: () => void | Promise<unknown>;
};

export function DialogPdfPreview({
  filename,
  url,
  blob,
  downloadUrl = url,
  isOpen,
  onOpenChange,
  heading,
  actions,
  onSaveToPersonal,
}: DialogPdfPreviewProps) {
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setBlobUrl(null);
      setFailed(false);
      setLoading(false);
      return;
    }

    if (!blob && (!url || !accessToken)) {
      setBlobUrl(null);
      setFailed(true);
      setLoading(false);
      return;
    }

    let objectUrl: string | null = null;
    let cancelled = false;

    setBlobUrl(null);
    setFailed(false);
    setLoading(true);

    const source = blob ? Promise.resolve(blob) : fetchAuthedBlob(url as string);

    void source
      .then((data) => {
        if (cancelled) return;
        const pdfBlob =
          data.type === 'application/pdf' ? data : new Blob([data], { type: 'application/pdf' });
        objectUrl = URL.createObjectURL(pdfBlob);
        setBlobUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [accessToken, blob, isOpen, url]);

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="top" className="max-sm:items-stretch max-sm:p-0">
        <Modal.Dialog className="flex h-[80dvh] max-h-full flex-col max-sm:h-dvh max-sm:min-h-dvh max-sm:max-w-none max-sm:rounded-none max-sm:shadow-none sm:max-w-[min(96vw,1200px)]">
          <Modal.CloseTrigger />
          <Modal.Header className="gap-2 pe-10">
            <Modal.Heading className={heading ? 'min-w-0 flex-1' : 'min-w-0 flex-1 truncate'}>{heading ?? filename}</Modal.Heading>
            <HeaderButtons
              actions={actions}
              blob={blob}
              blobUrl={blobUrl}
              downloadUrl={downloadUrl}
              filename={filename}
              iframeRef={iframeRef}
              onSaveToPersonal={onSaveToPersonal}
            />
          </Modal.Header>
          <Modal.Body className="relative flex min-h-0 flex-1 flex-col items-stretch !overflow-hidden">
            {loading ? (
              <div className="flex flex-1 items-center justify-center">
                <Spinner color="accent" size="lg" />
              </div>
            ) : failed ? (
              <div className="flex flex-1 items-center justify-center">
                <p className="text-muted text-sm">Не удалось загрузить PDF</p>
              </div>
            ) : blobUrl ? (
              <iframe
                ref={iframeRef}
                title={filename}
                src={blobUrl}
                className="min-h-0 w-full flex-1 border-0"
              />
            ) : null}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
