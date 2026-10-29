'use client';

import { ArrowDownToLine } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { useState } from 'react';
import { downloadAuthedFile, triggerBrowserDownload } from '@/lib/download';

type HeaderButtonsProps = {
  filename: string;
  downloadUrl?: string;
  blob?: Blob;
};

export function HeaderButtons({ filename, downloadUrl, blob }: HeaderButtonsProps) {
  const [isDownloading, setIsDownloading] = useState(false);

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
      <Button isDisabled={isDownloading || (!downloadUrl && !blob)} size="sm" variant="outline" onPress={handleDownload}>
        {isDownloading ? <Spinner color="current" size="sm" /> : <ArrowDownToLine className="size-4" />}
        Скачать
      </Button>
    </div>
  );
}
