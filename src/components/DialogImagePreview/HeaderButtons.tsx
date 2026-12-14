'use client';

import type { ReactNode } from 'react';

import { PreviewHeaderActions } from '@/components/PreviewHeaderActions';

type HeaderButtonsProps = {
  filename: string;
  downloadUrl?: string;
  blob?: Blob;
  blobUrl: string | null;
  actions?: ReactNode;
  onSaveToPersonal?: () => void | Promise<unknown>;
};

export function HeaderButtons({
  filename,
  downloadUrl,
  blob,
  blobUrl,
  actions,
  onSaveToPersonal,
}: HeaderButtonsProps) {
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
