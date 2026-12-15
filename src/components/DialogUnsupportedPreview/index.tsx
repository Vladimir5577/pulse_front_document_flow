'use client';

import { File } from '@gravity-ui/icons';
import { useEffect, type ReactNode } from 'react';

import {
  PreviewModalShell,
  type PreviewBodyProps,
} from '@/components/DialogFilesPreviewer/PreviewModalShell';

export function UnsupportedPreviewBody({ filename, onPrintReady }: PreviewBodyProps) {
  useEffect(() => {
    onPrintReady(null);
  }, [onPrintReady]);

  return (
    <div className="flex w-full max-w-md flex-col items-center gap-3 px-4 text-center">
      <div className="bg-default text-muted flex size-14 items-center justify-center rounded-full">
        <File className="size-7" />
      </div>
      <p className="text-foreground max-w-full text-sm font-medium break-all">{filename}</p>
      <p className="text-muted text-sm">Предварительный просмотр файла не поддерживается</p>
    </div>
  );
}

type DialogUnsupportedPreviewProps = {
  filename: string;
  url?: string;
  blob?: Blob;
  downloadUrl?: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  heading?: ReactNode;
  actions?: ReactNode;
  onSaveToPersonal?: () => void | Promise<unknown>;
};

const NOOP = () => undefined;

export function DialogUnsupportedPreview({
  filename,
  url,
  blob,
  downloadUrl = url,
  isOpen,
  onOpenChange,
  heading,
  actions,
  onSaveToPersonal,
}: DialogUnsupportedPreviewProps) {
  return (
    <PreviewModalShell
      actions={actions}
      blob={blob}
      bodyClassName="min-h-[160px] items-center justify-center max-sm:min-h-0 max-sm:flex-1"
      dialogHeightClass=""
      dialogMaxWidthClass="sm:max-w-lg"
      downloadUrl={downloadUrl}
      filename={filename}
      heading={heading}
      hidePrint
      isOpen={isOpen}
      isPrintDisabled
      onOpenChange={onOpenChange}
      onPrint={NOOP}
      onSaveToPersonal={onSaveToPersonal}
    >
      <UnsupportedPreviewBody
        blob={blob}
        filename={filename}
        isOpen={isOpen}
        url={url}
        onPrintReady={NOOP}
      />
    </PreviewModalShell>
  );
}
