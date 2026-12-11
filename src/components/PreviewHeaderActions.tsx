'use client';

import { ArrowDownToLine, FolderPlus, Printer } from '@gravity-ui/icons';
import { Button, Spinner, Tooltip } from '@heroui/react';
import { useState, type ReactNode } from 'react';

import { downloadAuthedFile, triggerBrowserDownload } from '@/lib/download';
import { cn } from '@/lib/utils';

type PreviewHeaderActionsProps = {
  filename: string;
  downloadUrl?: string;
  blob?: Blob;
  actions?: ReactNode;
  actionsAlign?: 'start' | 'end';
  hideDownload?: boolean;
  hidePrint?: boolean;
  isPrintDisabled: boolean;
  onPrint: () => void;
  onSaveToPersonal?: () => void | Promise<unknown>;
};

export function PreviewHeaderActions({
  filename,
  downloadUrl,
  blob,
  actions,
  actionsAlign = 'end',
  hideDownload = false,
  hidePrint = false,
  isPrintDisabled,
  onPrint,
  onSaveToPersonal,
}: PreviewHeaderActionsProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [isSavingPersonal, setIsSavingPersonal] = useState(false);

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

  const handleSaveToPersonal = async () => {
    if (!onSaveToPersonal || isSavingPersonal) return;
    setIsSavingPersonal(true);
    try {
      await onSaveToPersonal();
    } finally {
      setIsSavingPersonal(false);
    }
  };

  const downloadDisabled = isDownloading || (!downloadUrl && !blob);

  const downloadButton = (
    <Button
      aria-label="Скачать"
      className="max-sm:px-2"
      isDisabled={downloadDisabled}
      size="sm"
      variant="outline"
      onPress={() => void handleDownload()}
    >
      {isDownloading ? (
        <Spinner color="current" size="sm" />
      ) : (
        <ArrowDownToLine className="size-4" />
      )}
      <span className="hidden sm:inline">Скачать</span>
    </Button>
  );

  const savePersonalButton = (
    <Button
      aria-label="Сохранить в Мои файлы"
      className="max-md:px-2"
      isDisabled={isSavingPersonal}
      size="sm"
      variant="outline"
      onPress={() => void handleSaveToPersonal()}
    >
      {isSavingPersonal ? (
        <Spinner color="current" size="sm" />
      ) : (
        <FolderPlus className="size-4" />
      )}
      <span className="hidden md:inline">В Мои файлы</span>
    </Button>
  );

  const printButton = (
    <Button
      aria-label="Распечатать"
      className="max-lg:px-2"
      isDisabled={isPrintDisabled}
      size="sm"
      variant="outline"
      onPress={onPrint}
    >
      <Printer className="size-4" />
      <span className="hidden lg:inline">Распечатать</span>
    </Button>
  );

  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-2',
        actionsAlign === 'start' ? 'justify-start' : 'justify-end',
      )}
    >
      {actions}
      {!hideDownload ? (
        <Tooltip delay={400}>
          {downloadDisabled ? <span className="inline-flex">{downloadButton}</span> : downloadButton}
          <Tooltip.Content>Скачать</Tooltip.Content>
        </Tooltip>
      ) : null}
      {onSaveToPersonal ? (
        <Tooltip delay={400}>
          {isSavingPersonal ? (
            <span className="inline-flex">{savePersonalButton}</span>
          ) : (
            savePersonalButton
          )}
          <Tooltip.Content>Сохранить в Мои файлы</Tooltip.Content>
        </Tooltip>
      ) : null}
      {!hidePrint ? (
        <Tooltip delay={400}>
          {isPrintDisabled ? <span className="inline-flex">{printButton}</span> : printButton}
          <Tooltip.Content>Распечатать</Tooltip.Content>
        </Tooltip>
      ) : null}
    </div>
  );
}
