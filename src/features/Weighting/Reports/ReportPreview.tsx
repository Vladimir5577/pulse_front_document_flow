'use client';

import { ArrowDownToLine, Printer } from '@gravity-ui/icons';
import { Button, Modal, Spinner } from '@heroui/react';
import { useEffect, useRef, useState } from 'react';

import { fetchAuthedBlob, triggerBrowserDownload } from '@/lib/download';

interface ReportPreviewProps {
  open: boolean;
  title: string;
  /** URL защищённого отчёта; запрашивается с Bearer-токеном. */
  url: string | null;
  filename: string;
  onClose: () => void;
}

export function ReportPreview({ open, title, url, filename, onClose }: ReportPreviewProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const blobRef = useRef<Blob | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !url) {
      setBlobUrl(null);
      blobRef.current = null;
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;

    setLoading(true);
    setError(null);
    setBlobUrl(null);

    fetchAuthedBlob(url)
      .then((blob) => {
        if (cancelled) {
          return;
        }
        blobRef.current = blob;
        createdUrl = URL.createObjectURL(new Blob([blob], { type: 'text/html;charset=utf-8' }));
        setBlobUrl(createdUrl);
      })
      .catch((loadError: unknown) => {
        if (cancelled) {
          return;
        }
        setError(loadError instanceof Error ? loadError.message : 'Не удалось сформировать отчёт');
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [open, url]);

  const handlePrint = () => {
    const frame = iframeRef.current;
    if (!frame?.contentWindow) {
      return;
    }
    frame.contentWindow.focus();
    frame.contentWindow.print();
  };

  const handleDownload = () => {
    if (!blobRef.current) {
      return;
    }
    triggerBrowserDownload(blobRef.current, filename);
  };

  return (
    <Modal
      isOpen={open}
      onOpenChange={(next) => {
        if (!next) {
          onClose();
        }
      }}
    >
      <Modal.Backdrop>
        <Modal.Container>
          <Modal.Dialog className="sm:max-w-5xl">
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>{title}</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              {loading ? (
                <div className="flex h-[60vh] items-center justify-center">
                  <Spinner color="accent" size="lg" />
                </div>
              ) : error ? (
                <p className="text-danger py-10 text-sm">{error}</p>
              ) : blobUrl ? (
                <iframe
                  ref={iframeRef}
                  className="h-[68vh] w-full rounded-lg border border-separator bg-white"
                  src={blobUrl}
                  title={title}
                />
              ) : (
                <p className="text-muted py-10 text-sm">Отчёт ещё не сформирован.</p>
              )}
            </Modal.Body>
            <Modal.Footer>
              <Button isDisabled={!blobUrl} variant="secondary" onPress={handlePrint}>
                <Printer className="size-4" />
                Печать
              </Button>
              <Button isDisabled={!blobUrl} variant="secondary" onPress={handleDownload}>
                <ArrowDownToLine className="size-4" />
                Скачать HTML
              </Button>
              <Button variant="tertiary" onPress={onClose}>
                Закрыть
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
