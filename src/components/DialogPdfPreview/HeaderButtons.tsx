'use client';

import { ArrowDownToLine, Printer } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { useState, type ReactNode, type RefObject } from 'react';
import { downloadAuthedFile } from '@/lib/download';

type HeaderButtonsProps = {
  filename: string;
  downloadUrl: string;
  blobUrl: string | null;
  iframeRef: RefObject<HTMLIFrameElement | null>;
  actions?: ReactNode;
};

export function HeaderButtons({ filename, downloadUrl, blobUrl, iframeRef, actions }: HeaderButtonsProps) {
  const [isDownloading, setIsDownloading] = useState(false);

  const handlePrint = () => {
    iframeRef.current?.contentWindow?.focus();
    iframeRef.current?.contentWindow?.print();
  };

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      await downloadAuthedFile(downloadUrl, filename);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="flex items-center gap-1">
      {actions}
      <Button isDisabled={isDownloading} className={actions ? 'ml-2' : undefined} size="sm" variant="outline" onPress={handleDownload}>
        {isDownloading ? <Spinner color="current" size="sm" /> : <ArrowDownToLine className="size-4" />}
        Скачать
      </Button>
      <Button isDisabled={!blobUrl} className="ml-2" size="sm" variant="outline" onPress={handlePrint}>
        <Printer className="size-4" />
        Распечатать
      </Button>
    </div>
  );
}
