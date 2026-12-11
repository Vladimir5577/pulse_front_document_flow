'use client';

import type { ReactNode, RefObject } from 'react';

import { PreviewHeaderActions } from '@/components/PreviewHeaderActions';

type HeaderButtonsProps = {
  filename: string;
  downloadUrl?: string;
  blob?: Blob;
  ready: boolean;
  bodyRef: RefObject<HTMLDivElement | null>;
  styleRef: RefObject<HTMLDivElement | null>;
  actions?: ReactNode;
  actionsAlign?: 'start' | 'end';
  hideDownload?: boolean;
  hidePrint?: boolean;
  onSaveToPersonal?: () => void | Promise<unknown>;
};

export function HeaderButtons({
  filename,
  downloadUrl,
  blob,
  ready,
  bodyRef,
  styleRef,
  actions,
  actionsAlign = 'end',
  hideDownload = false,
  hidePrint = false,
  onSaveToPersonal,
}: HeaderButtonsProps) {
  const handlePrint = () => {
    const body = bodyRef.current;
    if (!body) return;

    const win = window.open('', '_blank');
    if (!win) return;

    const clone = body.cloneNode(true) as HTMLElement;
    const sections = clone.querySelectorAll('section.docx');
    const last = sections[sections.length - 1];
    const article = last?.querySelector('article');
    // Word ставит lastRenderedPageBreak в конец, превью из-за этого рисует пустую секцию.
    if (
      sections.length > 1
      && article
      && !article.textContent?.trim()
      && !article.querySelector('img, table, svg, canvas')
    ) {
      last.remove();
    }

    win.document.title = filename;
    win.document.head.innerHTML = `${styleRef.current?.innerHTML ?? ''}
<style>
  @page { margin: 0; }
  .docx-wrapper { padding: 0 !important; background: transparent !important; }
  .docx-wrapper > section.docx {
    margin: 0 !important;
    box-shadow: none !important;
    break-after: page;
  }
  .docx-wrapper > section.docx:last-child { break-after: auto; }
</style>`;
    win.document.body.innerHTML = clone.innerHTML;
    win.document.body.style.margin = '0';
    win.focus();
    win.print();
  };

  return (
    <PreviewHeaderActions
      actions={actions}
      actionsAlign={actionsAlign}
      blob={blob}
      downloadUrl={downloadUrl}
      filename={filename}
      hideDownload={hideDownload}
      hidePrint={hidePrint}
      isPrintDisabled={!ready}
      onPrint={handlePrint}
      onSaveToPersonal={onSaveToPersonal}
    />
  );
}
