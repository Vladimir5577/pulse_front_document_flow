'use client';

import { Button, Modal, Spinner } from '@heroui/react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { fetchAuthedBlob } from '@/lib/download';
import { parseXlsxSheets, type XlsxSheetPreview } from '@/lib/parsers/parseXlsx';
import { useAppSelector } from '@/redux/hooks';
import { HeaderButtons } from './HeaderButtons';

// ponytail: first 2000 rows, virtualize if huge workbooks matter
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
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sheets, setSheets] = useState<XlsxSheetPreview[]>([]);
  const [activeSheet, setActiveSheet] = useState(0);
  const tableRef = useRef<HTMLTableElement>(null);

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

    let cancelled = false;

    setFailed(false);
    setLoading(true);
    setSheets([]);
    setActiveSheet(0);

    const source = blob ? Promise.resolve(blob) : fetchAuthedBlob(url as string);

    void source
      .then((data) => parseXlsxSheets(data, { maxRows: MAX_PREVIEW_ROWS, filename }))
      .then((parsed) => {
        if (!cancelled) setSheets(parsed);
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

  const sheet = sheets[activeSheet] ?? null;
  const colCount = useMemo(
    () => (sheet ? Math.max(0, ...sheet.rows.map((row) => row.length)) : 0),
    [sheet],
  );
  const truncated = sheet != null && sheet.totalRows > MAX_PREVIEW_ROWS;

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="top" className="max-sm:items-stretch max-sm:p-0">
        <Modal.Dialog className="flex h-[80dvh] max-h-full flex-col max-sm:h-dvh max-sm:min-h-dvh max-sm:max-w-none max-sm:rounded-none max-sm:shadow-none sm:max-w-[min(96vw,1200px)]">
          <Modal.CloseTrigger />
          <Modal.Header className="gap-2 pe-10">
            <Modal.Heading className={heading ? 'min-w-0 flex-1' : 'min-w-0 flex-1 truncate'}>{heading ?? filename}</Modal.Heading>
            <HeaderButtons
              actions={actions}
              blob={blob}
              downloadUrl={downloadUrl}
              filename={filename}
              ready={sheet != null}
              tableRef={tableRef}
              onSaveToPersonal={onSaveToPersonal}
            />
          </Modal.Header>
          <Modal.Body className="relative flex min-h-0 flex-1 flex-col items-stretch gap-2 !overflow-hidden">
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
                  <tbody>
                    {sheet.rows.map((row, rowIndex) => (
                      <tr key={rowIndex}>
                        <th className="bg-default text-muted border-border border px-2 py-1 text-right font-medium">
                          {rowIndex + 1}
                        </th>
                        {Array.from({ length: colCount }, (_, colIndex) => (
                          <td
                            key={colIndex}
                            className="border-border/80 border px-2 py-1 whitespace-nowrap"
                          >
                            {row[colIndex] ?? ''}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
