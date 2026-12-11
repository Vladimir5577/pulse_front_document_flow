'use client';

import type { ReactNode, RefObject } from 'react';

import { PreviewHeaderActions } from '@/components/PreviewHeaderActions';

type HeaderButtonsProps = {
  filename: string;
  downloadUrl?: string;
  blob?: Blob;
  ready: boolean;
  tableRef: RefObject<HTMLTableElement | null>;
  actions?: ReactNode;
  onSaveToPersonal?: () => void | Promise<unknown>;
};

export function HeaderButtons({
  filename,
  downloadUrl,
  blob,
  ready,
  tableRef,
  actions,
  onSaveToPersonal,
}: HeaderButtonsProps) {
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

  return (
    <PreviewHeaderActions
      actions={actions}
      blob={blob}
      downloadUrl={downloadUrl}
      filename={filename}
      isPrintDisabled={!ready}
      onPrint={handlePrint}
      onSaveToPersonal={onSaveToPersonal}
    />
  );
}
