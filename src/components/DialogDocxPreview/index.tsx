'use client';

import { Spinner } from '@heroui/react';
import { renderAsync } from 'docx-preview';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import {
  PreviewModalShell,
  usePreviewPrint,
  type PreviewBodyProps,
} from '@/components/DialogFilesPreviewer/PreviewModalShell';
import { fetchAuthedBlob } from '@/lib/download';
import { isOleCompound } from '@/lib/parsers/oleCfb';
import { parseDocHtml } from '@/lib/parsers/parseDoc';
import { useAppSelector } from '@/redux/hooks';

/**
 * Безопасный рендер DOCX (SEC-001).
 *
 * docx-preview 0.4.0 по умолчанию вставляет встроенный HTML документа (altChunk)
 * в <iframe srcdoc> без sandbox — такой HTML исполняется в origin портала и видит
 * токены в localStorage. Внешнюю ссылку из DOCX библиотека кладёт в href как есть,
 * включая javascript:. Поэтому altChunk выключаем, а ссылки после рендера чистим.
 */
const SAFE_LINK_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

function neutralizeUnsafeLinks(root: ParentNode): void {
  root.querySelectorAll('a[href]').forEach((anchor) => {
    const raw = anchor.getAttribute('href') ?? '';
    if (raw.startsWith('#')) return;
    let protocol = '';
    try {
      protocol = new URL(raw, window.location.href).protocol;
    } catch {
      protocol = '';
    }
    if (!SAFE_LINK_PROTOCOLS.has(protocol)) {
      anchor.removeAttribute('href');
      return;
    }
    anchor.setAttribute('target', '_blank');
    anchor.setAttribute('rel', 'noopener noreferrer');
  });
}

/**
 * docx-preview 0.4.x ошибочно превращает w:textDirection="lrTb" (обычный
 * горизонтальный текст) в writing-mode: vertical-lr. Word и OnlyOffice
 * трактуют lrTb как горизонтальный текст, поэтому после рендера сбрасываем
 * такие ячейки обратно. Вертикальные btLr/tbRl не трогаем.
 */
function normalizeHorizontalTextDirection(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>('[style*="writing-mode"]').forEach((element) => {
    if (element.style.writingMode === 'vertical-lr') {
      element.style.writingMode = 'horizontal-tb';
      element.style.removeProperty('transform');
    }
  });
}

async function renderDocxSafely(
  data: Blob,
  bodyContainer: HTMLElement,
  styleContainer?: HTMLElement,
): Promise<void> {
  await renderAsync(data, bodyContainer, styleContainer, {
    inWrapper: true,
    breakPages: true,
    ignoreLastRenderedPageBreak: false,
    renderAltChunks: false,
  });
  neutralizeUnsafeLinks(bodyContainer);
  normalizeHorizontalTextDirection(bodyContainer);
}

export function DocxPreviewBody({
  filename,
  url,
  blob,
  isOpen,
  onPrintReady,
}: PreviewBodyProps) {
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const styleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setFailed(false);
      setLoading(false);
      setReady(false);
      if (bodyRef.current) bodyRef.current.innerHTML = '';
      if (styleRef.current) styleRef.current.innerHTML = '';
      return;
    }

    if (!blob && (!url || !accessToken)) {
      setFailed(true);
      setLoading(false);
      setReady(false);
      return;
    }

    let cancelled = false;

    setFailed(false);
    setLoading(true);
    setReady(false);

    const source = blob ? Promise.resolve(blob) : fetchAuthedBlob(url as string);

    void source
      .then(async (data) => {
        if (cancelled || !bodyRef.current) return;
        bodyRef.current.innerHTML = '';
        if (styleRef.current) styleRef.current.innerHTML = '';
        const header = new Uint8Array(await data.slice(0, 8).arrayBuffer());
        if (isOleCompound(header)) {
          bodyRef.current.innerHTML = await parseDocHtml(data, filename);
        } else {
          // ponytail: HTML approximation of DOCX — convert to PDF on backend if layout fidelity matters
          await renderDocxSafely(data, bodyRef.current, styleRef.current ?? undefined);
        }
        if (!cancelled) setReady(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, blob, filename, isOpen, url]);

  useEffect(() => {
    if (!ready) {
      onPrintReady(null);
      return;
    }
    onPrintReady(() => {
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
        sections.length > 1 &&
        article &&
        !article.textContent?.trim() &&
        !article.querySelector('img, table, svg, canvas')
      ) {
        last.remove();
      }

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
      win.document.title = filename;
      win.document.body.innerHTML = clone.innerHTML;
      win.document.body.style.margin = '0';
      win.focus();
      win.print();
    });
    return () => onPrintReady(null);
  }, [filename, onPrintReady, ready]);

  return (
    <>
      {loading ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center">
          <Spinner color="accent" size="lg" />
        </div>
      ) : null}
      {failed ? (
        <p className="text-muted text-sm">Не удалось загрузить документ</p>
      ) : null}
      <div ref={styleRef} className="hidden" />
      <div
        ref={bodyRef}
        className={[
          // серый фон/поля страниц рисует сам docx-preview (.docx-wrapper)
          'min-h-0 w-full flex-1 overflow-auto text-black',
          loading || failed ? 'hidden' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      />
    </>
  );
}

type DialogDocxPreviewProps = {
  filename: string;
  /** JWT-защищённый URL для просмотра (inline). Не нужен, если передан `blob`. */
  url?: string;
  /** Уже скачанный файл. Чат AI держит вложение в памяти, без URL. */
  blob?: Blob;
  /** JWT-защищённый URL для скачивания; по умолчанию = `url`. */
  downloadUrl?: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  heading?: ReactNode;
  actions?: ReactNode;
  actionsAlign?: 'start' | 'end';
  hideDownload?: boolean;
  hidePrint?: boolean;
  onSaveToPersonal?: () => void | Promise<unknown>;
};

export function DialogDocxPreview({
  filename,
  url,
  blob,
  downloadUrl = url,
  isOpen,
  onOpenChange,
  heading,
  actions,
  actionsAlign = 'start',
  hideDownload = false,
  hidePrint = false,
  onSaveToPersonal,
}: DialogDocxPreviewProps) {
  const { canPrint, onPrint, onPrintReady } = usePreviewPrint();

  return (
    <PreviewModalShell
      actions={actions}
      actionsAlign={actionsAlign}
      blob={blob}
      bodyClassName="relative items-stretch !overflow-hidden"
      downloadUrl={downloadUrl}
      filename={filename}
      heading={heading}
      hideDownload={hideDownload}
      hidePrint={hidePrint}
      isOpen={isOpen}
      isPrintDisabled={!canPrint}
      onOpenChange={onOpenChange}
      onPrint={onPrint}
      onSaveToPersonal={onSaveToPersonal}
    >
      <DocxPreviewBody
        blob={blob}
        filename={filename}
        isOpen={isOpen}
        url={url}
        onPrintReady={onPrintReady}
      />
    </PreviewModalShell>
  );
}
