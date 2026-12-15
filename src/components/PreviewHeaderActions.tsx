'use client';

import { ArrowDownToLine, FolderPlus, Printer } from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';
import { useState, type ReactNode } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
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
      icon: isDownloading ? (
        <Spinner color="current" size="sm" />
      ) : (
        <ArrowDownToLine className="size-4" />
      ),
      isDisabled: isDownloading || (!downloadUrl && !blob),
      onPress: () => void handleDownload(),
    });
  }
  if (onSaveToPersonal) {
    buttons.push({
      key: 'save-personal',
      label: 'Сохранить в Мои файлы',
      icon: isSavingPersonal ? (
        <Spinner color="current" size="sm" />
      ) : (
        <FolderPlus className="size-4" />
      ),
      isDisabled: isSavingPersonal,
      onPress: () => void handleSaveToPersonal(),
    });
  }
  if (!hidePrint) {
    buttons.push({
      key: 'print',
      label: 'Распечатать',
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
        <ButtonIcon
          key={item.key}
          className="rounded-full"
          isDisabled={item.isDisabled}
          label={item.label}
          size="sm"
          variant="outline"
          onPress={item.onPress}
        >
          {item.icon}
        </ButtonIcon>
      ))}
    </div>
  );
}
