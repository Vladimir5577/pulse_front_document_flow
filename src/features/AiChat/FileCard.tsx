'use client';

import { ArrowDownToLine, ArrowRotateRight, Printer, Xmark } from '@gravity-ui/icons';
import { Button, Modal, Popover, Spinner } from '@heroui/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { DialogDocxPreview } from '@/components/DialogDocxPreview';
import { DialogImagePreview } from '@/components/DialogImagePreview';
import { DialogPdfPreview } from '@/components/DialogPdfPreview';
import { DialogXlsxPreview } from '@/components/DialogXlsxPreview';
import { toast } from '@/components/Toast';
import {
  getExtensionBadgeClass,
  getFileExtension,
} from '@/features/DocumentsFlow/DocumentDetail/documentFilesIndex';
import { triggerBrowserDownload } from '@/lib/download';
import { formatFileSize } from '@/lib/utils';

import { buildOfficeFile, downloadName, SAVE_FORMATS, type SaveFormat } from './officeExport';
import { documentHtml, parseDocBlocks, type ReplyFile } from './officeReply';
import type { ChatContentPart } from './streamChat';

export type PreviewSource = {
  name: string;
  size: number;
  src?: string;
  blob?: Blob;
  part?: ChatContentPart;
};

export type PreviewRequest = { kind: 'source'; file: PreviewSource } | { kind: 'result'; file: ReplyFile };

type View =
  | { mode: 'loading' }
  | { mode: 'error'; message: string }
  | { mode: 'paper' }
  | { mode: 'text'; text: string };

type SourceDialog = 'docx' | 'image' | 'pdf' | 'sheet';

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Не удалось открыть файл';
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sourceDialog(target: PreviewRequest | null): { kind: SourceDialog; file: PreviewSource } | null {
  if (target?.kind !== 'source' || !target.file.blob) return null;
  const kind = kindOf(target.file.name, target.file.blob);
  if (kind === 'docx' || kind === 'doc') return { kind: 'docx', file: target.file };
  if (kind === 'image' || kind === 'pdf' || kind === 'sheet') return { kind, file: target.file };
  return null;
}

function kindOf(name: string, blob: Blob): 'image' | 'pdf' | 'docx' | 'doc' | 'sheet' | 'text' {
  const ext = getFileExtension(name);
  const type = blob.type;
  if (type.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg', 'avif', 'ico', 'tif', 'tiff'].includes(ext)) {
    return 'image';
  }
  if (type === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (ext === 'docx') return 'docx';
  if (ext === 'doc') return 'doc';
  if (ext === 'xlsx' || ext === 'xlsm' || ext === 'xls') return 'sheet';
  return 'text';
}

function inlineNodes(text: string): ReactNode {
  return text.split('**').map((part, index) =>
    index % 2 === 1 ? <strong key={index}>{part}</strong> : <span key={index}>{part}</span>,
  );
}

function Paper({ body }: { body: string }) {
  const blocks = parseDocBlocks(body);
  return (
    <div className="mx-auto min-h-full max-w-[794px] bg-white px-10 py-8 text-black shadow-surface">
      {blocks.map((block, index) => {
        if (block.kind === 'h') {
          const Tag = block.level === 1 ? 'h1' : block.level === 2 ? 'h2' : 'h3';
          const size = block.level === 1 ? 'text-2xl' : block.level === 2 ? 'text-xl' : 'text-lg';
          return (
            <Tag key={index} className={`${size} mt-4 mb-2 font-semibold`}>
              {inlineNodes(block.text)}
            </Tag>
          );
        }
        if (block.kind === 'table') {
          return (
            <table key={index} className="my-3 w-full border-collapse text-sm">
              <tbody>
                {block.rows.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {row.map((cell, cellIndex) => {
                      const Cell = rowIndex === 0 ? 'th' : 'td';
                      return (
                        <Cell
                          key={cellIndex}
                          className="border border-neutral-400 px-2 py-1 text-left align-top font-normal"
                        >
                          {inlineNodes(cell)}
                        </Cell>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          );
        }
        return (
          <p key={index} className="my-2 text-sm leading-relaxed whitespace-pre-wrap">
            {inlineNodes(block.text)}
          </p>
        );
      })}
    </div>
  );
}

async function saveReplyFile(file: ReplyFile, format: SaveFormat): Promise<void> {
  try {
    const blob = await buildOfficeFile({ name: file.name, blocks: parseDocBlocks(file.body) }, format);
    triggerBrowserDownload(blob, downloadName(file.name, format));
  } catch (error) {
    toast.error('Не удалось сохранить файл', { description: messageOf(error) });
  }
}

/** Печать из той же вкладки: window.open режет блокировщик всплывающих окон. */
function printFrame(): { doc: Document; win: Window } | null {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:800px;height:1100px;border:0';
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) {
    frame.remove();
    toast.error('Не удалось открыть печать');
    return null;
  }
  window.setTimeout(() => frame.remove(), 60_000);
  return { doc, win };
}

function printHtml(html: string) {
  const frame = printFrame();
  if (!frame) return;
  frame.doc.open();
  frame.doc.write(html);
  frame.doc.close();
  frame.win.focus();
  window.setTimeout(() => frame.win.print(), 50);
}

function SaveMenu({
  file,
  compact = false,
}: {
  file: ReplyFile;
  compact?: boolean;
}) {
  return (
    <Popover>
      <Popover.Trigger
        aria-label="Сохранить"
        className={
          compact
            ? 'hover:bg-default inline-flex size-8 items-center justify-center rounded-lg'
            : 'border-border hover:bg-default inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-sm'
        }
      >
        <ArrowDownToLine className="size-4" />
        {compact ? null : 'Сохранить'}
      </Popover.Trigger>
      <Popover.Content placement="bottom end">
        <Popover.Dialog className="w-40 p-1">
          <Popover.Heading className="text-muted px-2 py-1 text-xs font-normal">Сохранить как</Popover.Heading>
          {SAVE_FORMATS.map((format) => (
            <Button
              key={format}
              className="w-full justify-start"
              size="sm"
              variant="ghost"
              onPress={() => void saveReplyFile(file, format)}
            >
              {format.toUpperCase()}
            </Button>
          ))}
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}

function FileRow({
  name,
  meta,
  onOpen,
  actions,
}: {
  name: string;
  meta: string;
  onOpen?: () => void;
  actions?: ReactNode;
}) {
  const ext = getFileExtension(name) || 'file';
  const body = (
    <>
      <span
        className={`flex size-11 shrink-0 items-center justify-center rounded-lg text-2xs font-semibold uppercase ${getExtensionBadgeClass(name)}`}
      >
        {ext.slice(0, 4)}
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span
          className={`text-foreground block truncate text-sm font-medium ${onOpen ? 'underline-offset-2 hover:underline' : ''}`}
        >
          {name}
        </span>
        <span className="text-muted block truncate text-xs">{meta}</span>
      </span>
    </>
  );

  return (
    <div className="hover:bg-default/60 flex items-center gap-1 rounded-xl px-1.5 py-1.5">
      {onOpen ? (
        <Button className="h-auto min-h-0 min-w-0 flex-1 justify-start gap-3 px-1 py-0" variant="ghost" onPress={onOpen}>
          {body}
        </Button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3 px-1 py-1">{body}</div>
      )}
      {actions ? <div className="flex shrink-0 items-center">{actions}</div> : null}
    </div>
  );
}

export function ResultFileRow({
  file,
  onOpen,
  onRework,
}: {
  file: ReplyFile;
  onOpen: () => void;
  onRework: () => void;
}) {
  return (
    <FileRow
      actions={
        <>
          <SaveMenu compact file={file} />
          <Button isIconOnly aria-label="Доработать" size="sm" variant="ghost" onPress={onRework}>
            <ArrowRotateRight className="size-4" />
          </Button>
        </>
      }
      meta="DOC, DOCX, XLS, XLSX, PDF"
      name={file.name}
      onOpen={onOpen}
    />
  );
}

export function SourceFileRow({
  file,
  onOpen,
  onRework,
  onRemove,
}: {
  file: PreviewSource;
  onOpen?: () => void;
  onRework?: () => void;
  onRemove?: () => void;
}) {
  return (
    <FileRow
      actions={
        <>
          {onRework ? (
            <Button isIconOnly aria-label="Доработать" size="sm" variant="ghost" onPress={onRework}>
              <ArrowRotateRight className="size-4" />
            </Button>
          ) : null}
          {onRemove ? (
            <Button isIconOnly aria-label="Удалить вложение" size="sm" variant="ghost" onPress={onRemove}>
              <Xmark className="size-4" />
            </Button>
          ) : null}
        </>
      }
      meta={formatFileSize(file.size)}
      name={file.name}
      onOpen={onOpen}
    />
  );
}

export function FilePreviewModal({
  target,
  onOpenChange,
  onRework,
}: {
  target: PreviewRequest | null;
  onOpenChange: (open: boolean) => void;
  onRework?: () => void;
}) {
  const [view, setView] = useState<View>({ mode: 'loading' });
  const printRef = useRef<HTMLDivElement>(null);
  const title = target?.kind === 'result' ? target.file.name : (target?.file.name ?? '');

  useEffect(() => {
    if (!target) {
      setView({ mode: 'loading' });
      return;
    }
    let cancelled = false;
    setView({ mode: 'loading' });

    if (target.kind === 'result') {
      setView({ mode: 'paper' });
      return;
    }

    const blob = target.file.blob;
    if (!blob) {
      setView({ mode: 'error', message: 'После обновления страницы файл нужно прикрепить заново.' });
      return;
    }

    if (kindOf(target.file.name, blob) !== 'text') return;

    void blob
      .text()
      .then((text) => {
        if (!cancelled) setView({ mode: 'text', text: text.slice(0, 200_000) });
      })
      .catch((error: unknown) => {
        if (!cancelled) setView({ mode: 'error', message: messageOf(error) });
      });

    return () => {
      cancelled = true;
    };
  }, [target]);

  const printable = view.mode === 'paper' || view.mode === 'text';

  const handlePrint = () => {
    if (!target) return;
    if (view.mode === 'paper' && target.kind === 'result') {
      printHtml(documentHtml(parseDocBlocks(target.file.body), title));
      return;
    }
    const node = printRef.current;
    if (!node) return;
    printHtml(
      `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>@page{margin:12mm}body{margin:0;color:#111;font:14px "Times New Roman",serif}table{border-collapse:collapse}td,th{border:1px solid #222;padding:4px 8px;vertical-align:top}img{max-width:100%}</style></head><body>${node.innerHTML}</body></html>`,
    );
  };

  const opened = sourceDialog(target);
  if (opened?.file.blob) {
    const actions = onRework ? (
      <Button size="sm" variant="outline" onPress={onRework}>
        <ArrowRotateRight className="size-4" />
        Доработать
      </Button>
    ) : undefined;
    const preview = { actions, blob: opened.file.blob, filename: opened.file.name, isOpen: true, onOpenChange };
    if (opened.kind === 'docx') return <DialogDocxPreview {...preview} />;
    if (opened.kind === 'image') return <DialogImagePreview {...preview} />;
    if (opened.kind === 'pdf') return <DialogPdfPreview {...preview} />;
    return <DialogXlsxPreview {...preview} />;
  }

  return (
    <Modal.Backdrop isOpen={target != null} onOpenChange={onOpenChange}>
      <Modal.Container className="max-sm:items-stretch max-sm:p-0" placement="top">
        <Modal.Dialog className="flex h-[80dvh] max-h-full flex-col max-sm:h-dvh max-sm:min-h-dvh max-sm:max-w-none max-sm:rounded-none max-sm:shadow-none sm:max-w-[min(96vw,1200px)]">
          <Modal.CloseTrigger />
          <Modal.Header className="flex-wrap gap-2 pe-10">
            <Modal.Heading className="min-w-0 flex-1 truncate">{title}</Modal.Heading>
            <div className="flex flex-wrap items-center gap-1">
              {onRework ? (
                <Button size="sm" variant="outline" onPress={onRework}>
                  <ArrowRotateRight className="size-4" />
                  Доработать
                </Button>
              ) : null}
              {target?.kind === 'result' ? <SaveMenu file={target.file} /> : null}
              {target?.kind === 'source' && target.file.blob ? (
                <Button
                  size="sm"
                  variant="outline"
                  onPress={() => triggerBrowserDownload(target.file.blob as Blob, target.file.name)}
                >
                  <ArrowDownToLine className="size-4" />
                  Скачать
                </Button>
              ) : null}
              <Button isDisabled={!printable} size="sm" variant="outline" onPress={handlePrint}>
                <Printer className="size-4" />
                Распечатать
              </Button>
            </div>
          </Modal.Header>
          <Modal.Body className="relative flex min-h-0 flex-1 flex-col !overflow-hidden bg-surface-secondary p-0">
            {view.mode === 'loading' ? (
              <div className="absolute inset-0 z-10 flex items-center justify-center">
                <Spinner color="accent" size="lg" />
              </div>
            ) : null}
            {view.mode === 'error' ? <p className="text-muted p-4 text-sm">{view.message}</p> : null}
            {view.mode === 'paper' && target?.kind === 'result' ? (
              <div className="min-h-0 flex-1 overflow-auto p-4">
                <Paper body={target.file.body} />
              </div>
            ) : null}
            {view.mode === 'text' ? (
              <div ref={printRef} className="min-h-0 flex-1 overflow-auto bg-surface p-4">
                <pre className="text-sm whitespace-pre-wrap text-surface-foreground">{view.text}</pre>
              </div>
            ) : null}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
