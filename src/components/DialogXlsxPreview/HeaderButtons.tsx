'use client';

import { ArrowDownToLine, Printer } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { useState, type ReactNode, type RefObject } from 'react';
import { downloadAuthedFile } from '@/lib/download';

type HeaderButtonsProps = {
  filename: string;
  downloadUrl: string;
  ready: boolean;
  tableRef: RefObject<HTMLTableElement | null>;
  actions?: ReactNode;
};

export function HeaderButtons({ filename, downloadUrl, ready, tableRef, actions }: HeaderButtonsProps) {
  const [isDownloading, setIsDownloading] = useState(false);

  const handlePrint = () => {
    const table = tableRef.current;
    if (!table) return;

    const win = window.open('', '_blank');
    if (!win) return;

    win.document.title = filename;
    win.document.head.innerHTML =
      '<style>body{margin:16px;font:14px/1.4 sans-serif}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px 8px;white-space:pre-wrap}</style>';
    win.document.body.innerHTML = table.outerHTML;
    win.focus();
    win.print();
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
      <Button isDisabled={!ready} className="ml-2" size="sm" variant="outline" onPress={handlePrint}>
        <Printer className="size-4" />
        Распечатать
      </Button>
    </div>
  );
}
