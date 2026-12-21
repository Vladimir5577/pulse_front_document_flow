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

type HeaderButtonSpec = {
  key: string;
  label: string;
  shortLabel: string;
  buttonClass: string;
  labelClass: string;
  icon: ReactNode;
  isDisabled: boolean;
  onPress: () => void;
};

export function PreviewHeaderActions({
  filename,
  downloadUrl,
  blob,
  actions,
  actionsAlign = 'start',
  hideDownload = false,
  hidePrint = false,
  isPrintDisabled,
  onPrint,
  onSaveToPersonal,
}: PreviewHeaderActionsProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [isSavingPersonal, setIsSavingPersonal] = useState(false);

  const handleDownload = async () => {
    if (isDownloading) return;
    if (!downloadUrl) {
      if (blob) triggerBrowserDownload(blob, filename);
      return;
    }
    setIsDownloading(true);
    try {
      await downloadAuthedFile(downloadUrl, filename);
    } catch {
      // apiFetch показывает тост ошибки
    } finally {
      setIsDownloading(false);
    }
  };

  const handleSaveToPersonal = async () => {
    if (!onSaveToPersonal || isSavingPersonal) return;
    setIsSavingPersonal(true);
    try {
      await onSaveToPersonal();
    } catch {
      // ошибка обрабатывается вызывающей стороной / apiFetch
    } finally {
      setIsSavingPersonal(false);
    }
  };

  const buttons: HeaderButtonSpec[] = [];
  if (!hideDownload) {
    buttons.push({
      key: 'download',
      label: 'Скачать',
      shortLabel: 'Скачать',
      buttonClass: 'max-sm:w-9 max-sm:px-0 max-sm:rounded-full',
      labelClass: 'hidden sm:inline',
      icon: isDownloading ? <Spinner color="current" size="sm" /> : <ArrowDownToLine className="size-4" />,
      isDisabled: isDownloading || (!downloadUrl && !blob),
      onPress: () => void handleDownload(),
    });
  }
  if (onSaveToPersonal) {
    buttons.push({
      key: 'save-personal',
      label: 'Сохранить в Мои файлы',
      shortLabel: 'В Мои файлы',
      buttonClass: 'max-md:w-9 max-md:px-0 max-md:rounded-full',
      labelClass: 'hidden md:inline',
      icon: isSavingPersonal ? <Spinner color="current" size="sm" /> : <FolderPlus className="size-4" />,
      isDisabled: isSavingPersonal,
      onPress: () => void handleSaveToPersonal(),
    });
  }
  if (!hidePrint) {
    buttons.push({
      key: 'print',
      label: 'Распечатать',
      shortLabel: 'Распечатать',
      buttonClass: 'max-md:w-9 md:max-lg:w-8 max-lg:px-0 max-lg:rounded-full',
      labelClass: 'hidden lg:inline',
      icon: <Printer className="size-4" />,
      isDisabled: isPrintDisabled,
      onPress: onPrint,
    });
  }

  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-2',
        actionsAlign === 'start' ? 'justify-start' : 'justify-end',
      )}
    >
      {actions}
      {buttons.map((item) => (
        <Tooltip key={item.key} delay={400}>
          <Button
            aria-label={item.label}
            className={item.buttonClass}
            isDisabled={item.isDisabled}
            size="sm"
            variant="outline"
            onPress={item.onPress}
          >
            {item.icon}
            <span className={item.labelClass}>{item.shortLabel}</span>
          </Button>
          <Tooltip.Content>{item.label}</Tooltip.Content>
        </Tooltip>
      ))}
    </div>
  );
}
