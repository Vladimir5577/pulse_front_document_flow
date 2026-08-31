'use client';

import { ArrowDownToLine } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { useState } from 'react';
import { downloadAuthedFile } from '@/lib/download';

type HeaderButtonsProps = {
  filename: string;
  downloadUrl: string;
};

export function HeaderButtons({ filename, downloadUrl }: HeaderButtonsProps) {
  const [isDownloading, setIsDownloading] = useState(false);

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
      <Button isDisabled={isDownloading} size="sm" variant="outline" onPress={handleDownload}>
        {isDownloading ? <Spinner color="current" size="sm" /> : <ArrowDownToLine className="size-4" />}
        Скачать
      </Button>
    </div>
  );
}
