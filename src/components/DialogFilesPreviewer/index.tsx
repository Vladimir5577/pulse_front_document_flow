'use client';

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { AudioPreviewBody } from '@/components/DialogAudioPreview';
import { DocxPreviewBody } from '@/components/DialogDocxPreview';
import { ImagePreviewBody } from '@/components/DialogImagePreview';
import { PdfPreviewBody } from '@/components/DialogPdfPreview';
import { PptxPreviewBody } from '@/components/DialogPptxPreview';
import { UnsupportedPreviewBody } from '@/components/DialogUnsupportedPreview';
import { XlsxPreviewBody } from '@/components/DialogXlsxPreview';

import { PreviewModalShell, usePreviewPrint } from './PreviewModalShell';

export type FilePreviewKind = 'image' | 'docx' | 'pdf' | 'xlsx' | 'pptx' | 'audio' | 'unsupported';

export type PreviewFileItem = {
  id?: string | number;
  kind: FilePreviewKind;
  filename: string;
  url?: string;
  blob?: Blob;
  downloadUrl?: string;
  heading?: ReactNode;
  actions?: ReactNode;
  actionsAlign?: 'start' | 'end';
  hideDownload?: boolean;
  hidePrint?: boolean;
  onSaveToPersonal?: () => void | Promise<unknown>;
};

type SingleFilePreviewProps = Omit<PreviewFileItem, 'kind'> & {
  kind: FilePreviewKind | null;
  files?: undefined;
  initialIndex?: undefined;
  activeIndex?: undefined;
  onActiveIndexChange?: undefined;
};

type MultiFilePreviewProps = {
  files: readonly PreviewFileItem[];
  initialIndex?: number;
  activeIndex?: number;
  onActiveIndexChange?: (index: number) => void;
  kind?: undefined;
};

export type DialogFilesPreviewerProps = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
} & (SingleFilePreviewProps | MultiFilePreviewProps);

const BODY_CLASS_BY_KIND: Record<FilePreviewKind, string> = {
  image: 'items-center justify-center',
  pdf: 'relative items-stretch !overflow-hidden',
  docx: 'relative items-stretch !overflow-hidden',
  xlsx: 'relative items-stretch gap-2 !overflow-hidden',
  pptx: 'relative items-stretch gap-2 !overflow-hidden',
  audio: 'min-h-[160px] items-center justify-center max-sm:min-h-0 max-sm:flex-1',
  unsupported: 'min-h-[160px] items-center justify-center max-sm:min-h-0 max-sm:flex-1',
};

const PREVIEW_BODIES = {
  image: ImagePreviewBody,
  docx: DocxPreviewBody,
  pdf: PdfPreviewBody,
  xlsx: XlsxPreviewBody,
  pptx: PptxPreviewBody,
  audio: AudioPreviewBody,
  unsupported: UnsupportedPreviewBody,
} as const;

export function DialogFilesPreviewer(props: DialogFilesPreviewerProps) {
  const { isOpen, onOpenChange } = props;
  const isMultiMode = props.files !== undefined;
  const controlledIndex = isMultiMode ? props.activeIndex : undefined;
  const initialIndex = isMultiMode ? (props.initialIndex ?? 0) : 0;
  const onActiveIndexChange = isMultiMode ? props.onActiveIndexChange : undefined;

  const items = useMemo<readonly PreviewFileItem[]>(() => {
    if (props.files !== undefined) return props.files;
    if (!props.kind) return [];
    return [
      {
        id: props.id,
        kind: props.kind,
        filename: props.filename,
        url: props.url,
        blob: props.blob,
        downloadUrl: props.downloadUrl,
        heading: props.heading,
        actions: props.actions,
        actionsAlign: props.actionsAlign,
        hideDownload: props.hideDownload,
        hidePrint: props.hidePrint,
        onSaveToPersonal: props.onSaveToPersonal,
      },
    ];
  }, [props]);

  const [uncontrolledIndex, setUncontrolledIndex] = useState(initialIndex);

  useEffect(() => {
    if (!isMultiMode || controlledIndex !== undefined) return;
    if (isOpen) setUncontrolledIndex(initialIndex);
  }, [controlledIndex, initialIndex, isMultiMode, isOpen]);

  const rawIndex = controlledIndex ?? uncontrolledIndex;
  const currentIndex =
    items.length > 0 ? Math.min(Math.max(0, rawIndex), items.length - 1) : 0;
  const activeFile = items[currentIndex] ?? null;

  const goTo = useCallback(
    (nextIndex: number) => {
      if (nextIndex < 0 || nextIndex >= items.length) return;
      if (controlledIndex === undefined) setUncontrolledIndex(nextIndex);
      onActiveIndexChange?.(nextIndex);
    },
    [controlledIndex, items.length, onActiveIndexChange],
  );

  useEffect(() => {
    if (!isOpen || items.length <= 1) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      ) {
        return;
      }
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest('input, textarea, select, [contenteditable="true"]')
      ) {
        return;
      }
      if (event.key === 'ArrowLeft' && currentIndex > 0) {
        event.preventDefault();
        goTo(currentIndex - 1);
      } else if (event.key === 'ArrowRight' && currentIndex < items.length - 1) {
        event.preventDefault();
        goTo(currentIndex + 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [currentIndex, goTo, isOpen, items.length]);

  const { canPrint, onPrint: handlePrint, onPrintReady: handlePrintReady } = usePreviewPrint();

  if (!activeFile) return null;

  const activeKey = `${activeFile.id ?? currentIndex}:${activeFile.kind}:${activeFile.url ?? activeFile.filename}`;
  const Body = PREVIEW_BODIES[activeFile.kind];
  const hasNavigation = items.length > 1;

  const isCompactKind = activeFile.kind === 'audio' || activeFile.kind === 'unsupported';
  const isCompactDialog = !hasNavigation && isCompactKind;

  return (
    <PreviewModalShell
      actions={activeFile.actions}
      actionsAlign={activeFile.actionsAlign}
      blob={activeFile.blob}
      bodyClassName={BODY_CLASS_BY_KIND[activeFile.kind]}
      dialogHeightClass={
        isCompactDialog
          ? ''
          : hasNavigation || activeFile.kind === 'pptx'
            ? 'h-[85dvh]'
            : 'h-[80dvh]'
      }
      dialogMaxWidthClass={isCompactDialog ? 'sm:max-w-lg' : undefined}
      downloadUrl={activeFile.downloadUrl ?? activeFile.url}
      filename={activeFile.filename}
      headerActionsKey={activeKey}
      heading={activeFile.heading}
      hideDownload={activeFile.hideDownload}
      hidePrint={activeFile.hidePrint ?? isCompactKind}
      isOpen={isOpen}
      isPrintDisabled={!canPrint}
      navigation={
        hasNavigation
          ? {
            currentIndex,
            totalCount: items.length,
            onPrev: () => goTo(currentIndex - 1),
            onNext: () => goTo(currentIndex + 1),
          }
          : null
      }
      onOpenChange={onOpenChange}
      onPrint={handlePrint}
      onSaveToPersonal={activeFile.onSaveToPersonal}
    >
      <Body
        key={activeKey}
        blob={activeFile.blob}
        filename={activeFile.filename}
        isOpen={isOpen}
        url={activeFile.url}
        onPrintReady={handlePrintReady}
      />
    </PreviewModalShell>
  );
}
