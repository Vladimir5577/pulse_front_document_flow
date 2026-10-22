'use client';

import { ArrowDownToLine, Printer } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { useState, type ReactNode } from 'react';
import { downloadAuthedFile, triggerBrowserDownload } from '@/lib/download';

type HeaderButtonsProps = {
  filename: string;
  downloadUrl?: string;
  blob?: Blob;
  blobUrl: string | null;
  actions?: ReactNode;
};

export function HeaderButtons({ filename, downloadUrl, blob, blobUrl, actions }: HeaderButtonsProps) {
  const [isDownloading, setIsDownloading] = useState(false);

  const handlePrint = () => {
    if (!blobUrl) return;

    const win = window.open('', '_blank');
    if (!win) return;

    win.document.title = filename;
    win.document.body.style.margin = '0';

    const img = win.document.createElement('img');
    img.src = blobUrl;
    img.alt = filename;
    img.style.cssText =
      'display:block;max-width:100%;max-height:100vh;margin:auto;object-fit:contain';
    img.onload = () => {
      win.focus();
      win.print();
    };
    win.document.body.appendChild(img);
  };

  const handleDownload = async () => {
    if (!downloadUrl) {
      if (blob) triggerBrowserDownload(blob, filename);
      return;
    }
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
      <Button isDisabled={isDownloading || (!downloadUrl && !blob)} className={actions ? 'ml-2' : undefined} size="sm" variant="outline" onPress={handleDownload}>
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
