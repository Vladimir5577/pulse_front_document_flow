'use client';

import { Button, Spinner } from '@heroui/react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import {
  PreviewModalShell,
  usePreviewPrint,
  type PreviewBodyProps,
} from '@/components/DialogFilesPreviewer/PreviewModalShell';
import { fetchAuthedBlob } from '@/lib/download';
import { parseXlsxSheets, type XlsxSheetPreview } from '@/lib/parsers/parseXlsx';
import { useAppSelector } from '@/redux/hooks';

const MAX_PREVIEW_ROWS = 2000;

function excelColLabel(index: number): string {
  let n = index + 1;
  let label = '';
  while (n > 0) {
    n -= 1;
    label = String.fromCharCode(65 + (n % 26)) + label;
    n = Math.floor(n / 26);
  }
  return label;
}

export function XlsxPreviewBody({
  filename,
  url,
  blob,
  isOpen,
  onPrintReady,
}: PreviewBodyProps) {
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sheets, setSheets] = useState<XlsxSheetPreview[]>([]);
  const [activeSheet, setActiveSheet] = useState(0);
  const tableRef = useRef<HTMLTableElement>(null);
  const bodyRef = useRef<HTMLTableSectionElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setFailed(false);
      setLoading(false);
      setSheets([]);
      setActiveSheet(0);
      return;
    }

    if (!blob && (!url || !accessToken)) {
      setFailed(true);
      setLoading(false);
      setSheets([]);
      return;
    }

    const controller = new AbortController();

    setFailed(false);
    setLoading(true);
    setSheets([]);
    setActiveSheet(0);

    const source = blob ? Promise.resolve(blob) : fetchAuthedBlob(url as string, controller.signal);

    void source
      .then((data) => parseXlsxSheets(data, { maxRows: MAX_PREVIEW_ROWS, filename }))
      .then((parsed) => {
        if (!controller.signal.aborted) setSheets(parsed);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [accessToken, blob, filename, isOpen, url]);

  const sheet = sheets[activeSheet] ?? null;
  const colCount = useMemo(
    () => (sheet ? Math.max(0, ...sheet.rows.map((row) => row.length)) : 0),
    [sheet],
  );
  const truncated = sheet != null && sheet.totalRows > MAX_PREVIEW_ROWS;

  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body || !sheet) {
      onPrintReady(null);
      return;
    }
    body.replaceChildren();
    let index = 0;
    let frame = 0;
    const appendRows = (end: number) => {
      const rows = document.createDocumentFragment();
      for (; index < end && index < sheet.rows.length; index++) {
        const values = sheet.rows[index];
        const row = document.createElement('tr');
        const number = document.createElement('th');
        number.className = 'bg-default text-muted border-border border px-2 py-1 text-right font-medium';
        number.textContent = String(index + 1);
        row.append(number);
        for (let i = 0; i < colCount; i++) {
          const cell = row.insertCell();
          cell.className = 'border-border/80 border px-2 py-1 whitespace-nowrap';
          cell.textContent = values[i] ?? '';
        }
        rows.append(row);
      }
      body.append(rows);
    };

    appendRows(80);
    if (index < sheet.rows.length) {
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => appendRows(sheet.rows.length));
      });
    }

    onPrintReady(() => {
      const table = tableRef.current;
      if (!table) return;
      const win = window.open('', '_blank');
      if (!win) return;
      cancelAnimationFrame(frame);
      appendRows(sheet.rows.length);
      win.document.head.innerHTML =
        '<style>body{margin:16px;font:14px/1.4 sans-serif}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px 8px;white-space:pre-wrap}</style>';
      win.document.title = filename;
      win.document.body.innerHTML = table.outerHTML;
      win.focus();
      win.print();
    });
    return () => {
      cancelAnimationFrame(frame);
      onPrintReady(null);
    };
  }, [colCount, filename, onPrintReady, sheet]);

  return (
    <>
      {loading ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center">
          <Spinner color="accent" size="lg" />
        </div>
      ) : null}
      {failed ? (
        <p className="text-muted text-sm">Не удалось загрузить таблицу</p>
      ) : null}
      {sheets.length > 1 ? (
        <div className="flex flex-wrap gap-1">
          {sheets.map((item, index) => (
            <Button
              key={`${item.name}-${index}`}
              size="sm"
              variant={index === activeSheet ? 'primary' : 'ghost'}
              onPress={() => setActiveSheet(index)}
            >
              {item.name}
            </Button>
          ))}
        </div>
      ) : null}
      {truncated ? (
        <p className="text-muted text-xs">
          Показаны первые {MAX_PREVIEW_ROWS} строк из {sheet?.totalRows}
        </p>
      ) : null}
      {sheet ? (
        <div className="min-h-0 flex-1 overflow-auto">
          <table ref={tableRef} className="border-collapse text-sm">
            <thead>
              <tr>
                <th className="bg-default text-muted border-border sticky top-0 z-10 border px-2 py-1 text-center font-medium">
                  {' '}
                </th>
                {Array.from({ length: colCount }, (_, colIndex) => (
                  <th
                    key={colIndex}
                    className="bg-default text-muted border-border sticky top-0 z-10 border px-2 py-1 text-center font-medium"
                  >
                    {excelColLabel(colIndex)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody ref={bodyRef} />
          </table>
        </div>
      ) : null}
    </>
  );
}

type DialogXlsxPreviewProps = {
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
  onSaveToPersonal?: () => void | Promise<unknown>;
};

export function DialogXlsxPreview({
  filename,
  url,
  blob,
  downloadUrl = url,
  isOpen,
  onOpenChange,
  heading,
  actions,
  onSaveToPersonal,
}: DialogXlsxPreviewProps) {
  const { canPrint, onPrint, onPrintReady } = usePreviewPrint();

  return (
    <PreviewModalShell
      actions={actions}
      blob={blob}
      bodyClassName="relative items-stretch gap-2 !overflow-hidden"
      downloadUrl={downloadUrl}
      filename={filename}
      heading={heading}
      isOpen={isOpen}
      isPrintDisabled={!canPrint}
      onOpenChange={onOpenChange}
      onPrint={onPrint}
      onSaveToPersonal={onSaveToPersonal}
    >
      <XlsxPreviewBody
        blob={blob}
        filename={filename}
        isOpen={isOpen}
        url={url}
        onPrintReady={onPrintReady}
      />
    </PreviewModalShell>
  );
}
