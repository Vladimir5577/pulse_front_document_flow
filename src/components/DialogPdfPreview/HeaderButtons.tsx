'use client';

import type { ReactNode, RefObject } from 'react';

import { PreviewHeaderActions } from '@/components/PreviewHeaderActions';

type HeaderButtonsProps = {
  filename: string;
  downloadUrl?: string;
  blob?: Blob;
  blobUrl: string | null;
  iframeRef: RefObject<HTMLIFrameElement | null>;
  actions?: ReactNode;
  onSaveToPersonal?: () => void | Promise<unknown>;
};

export function HeaderButtons({
  filename,
  downloadUrl,
  blob,
  blobUrl,
  iframeRef,
  actions,
  onSaveToPersonal,
}: HeaderButtonsProps) {
  const handlePrint = () => {
    iframeRef.current?.contentWindow?.focus();
    iframeRef.current?.contentWindow?.print();
  };

  return (
    <PreviewHeaderActions
      actions={actions}
      blob={blob}
      downloadUrl={downloadUrl}
      filename={filename}
      isPrintDisabled={!blobUrl}
      onPrint={handlePrint}
      onSaveToPersonal={onSaveToPersonal}
    />
  );
}
