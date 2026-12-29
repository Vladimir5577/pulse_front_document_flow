'use client';

import { Spinner } from '@heroui/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import {
  PreviewModalShell,
  usePreviewPrint,
  type PreviewBodyProps,
} from '@/components/DialogFilesPreviewer/PreviewModalShell';
import { fetchAuthedBlob } from '@/lib/download';
import { useAppSelector } from '@/redux/hooks';

export function PdfPreviewBody({
  filename,
  url,
  blob,
  isOpen,
  onPrintReady,
}: PreviewBodyProps) {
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
    const controller = new AbortController();

    setBlobUrl(null);
    setFailed(false);
    setLoading(true);

    const source = blob ? Promise.resolve(blob) : fetchAuthedBlob(url as string, controller.signal);

    void source
      .then((data) => {
        if (controller.signal.aborted) return;
        const pdfBlob =
          data.type === 'application/pdf' ? data : new Blob([data], { type: 'application/pdf' });
        objectUrl = URL.createObjectURL(pdfBlob);
        setBlobUrl(objectUrl);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [accessToken, blob, isOpen, url]);

  useEffect(() => {
    if (!blobUrl) {
      onPrintReady(null);
      return;
    }
    onPrintReady(() => {
      iframeRef.current?.contentWindow?.focus();
      iframeRef.current?.contentWindow?.print();
    });
    return () => onPrintReady(null);
  }, [blobUrl, onPrintReady]);

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Spinner color="accent" size="lg" />
      </div>
    );
  }
  if (failed) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <p className="text-muted text-sm">Не удалось загрузить PDF</p>
      </div>
    );
  }
  if (!blobUrl) return null;

  return (
    <iframe
      ref={iframeRef}
      title={filename}
      src={blobUrl}
      className="min-h-0 w-full flex-1 border-0"
    />
  );
}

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
  const { canPrint, onPrint, onPrintReady } = usePreviewPrint();

  return (
    <PreviewModalShell
      actions={actions}
      blob={blob}
      bodyClassName="relative items-stretch !overflow-hidden"
      downloadUrl={downloadUrl}
      filename={filename}
      heading={heading}
      isOpen={isOpen}
      isPrintDisabled={!canPrint}
      onOpenChange={onOpenChange}
      onPrint={onPrint}
      onSaveToPersonal={onSaveToPersonal}
    >
      <PdfPreviewBody
        blob={blob}
        filename={filename}
        isOpen={isOpen}
        url={url}
        onPrintReady={onPrintReady}
      />
    </PreviewModalShell>
  );
}
