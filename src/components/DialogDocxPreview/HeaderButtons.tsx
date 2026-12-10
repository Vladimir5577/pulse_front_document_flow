'use client';

import { ArrowDownToLine, Printer } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { useState, type ReactNode, type RefObject } from 'react';
import { downloadAuthedFile, triggerBrowserDownload } from '@/lib/download';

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
}: HeaderButtonsProps) {
  const [isDownloading, setIsDownloading] = useState(false);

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

  return (
    <div className={`flex flex-wrap items-center gap-1 ${actionsAlign === 'start' ? 'justify-start' : 'justify-end'}`}>
      {actions}
      {!hideDownload ? (
        <Button isDisabled={isDownloading || (!downloadUrl && !blob)} className={actions ? 'ml-2' : undefined} size="sm" variant="outline" onPress={handleDownload}>
          {isDownloading ? <Spinner color="current" size="sm" /> : <ArrowDownToLine className="size-4" />}
          Скачать
        </Button>
      ) : null}
      {!hidePrint ? (
        <Button isDisabled={!ready} className={!hideDownload || actions ? 'ml-2' : undefined} size="sm" variant="outline" onPress={handlePrint}>
          <Printer className="size-4" />
          Распечатать
        </Button>
      ) : null}
    </div>
  );
}
