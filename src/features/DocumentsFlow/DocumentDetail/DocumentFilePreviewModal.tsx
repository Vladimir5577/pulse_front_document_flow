'use client';

import { Modal } from '@heroui/react';

import type { AttachmentPreviewKind } from '../documentAttachmentUtils';

export type DocumentFilePreview = {
  filename: string;
  kind: AttachmentPreviewKind;
  /** Object URL содержимого; освобождается вызывающим при закрытии. */
  url: string;
};

type DocumentFilePreviewModalProps = {
  preview: DocumentFilePreview | null;
  onClose: () => void;
};

export function DocumentFilePreviewModal({ preview, onClose }: DocumentFilePreviewModalProps) {
  return (
    <Modal.Backdrop
      isOpen={preview !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Modal.Container placement="center" className="max-sm:p-0">
        <Modal.Dialog className="flex h-[90dvh] w-[94vw] max-w-5xl flex-col max-sm:h-dvh max-sm:w-screen max-sm:rounded-none">
          <Modal.CloseTrigger />
          <Modal.Header className="shrink-0">
            <Modal.Heading className="truncate pe-8 text-base">
              {preview?.filename}
            </Modal.Heading>
          </Modal.Header>
          <Modal.Body className="min-h-0 flex-1 overflow-hidden p-0">
            {preview?.kind === 'pdf' ? (
              <iframe
                className="h-full w-full border-0"
                src={preview.url}
                title={preview.filename}
              />
            ) : preview ? (
              <div className="flex h-full w-full items-center justify-center overflow-auto p-4">
                {/* eslint-disable-next-line @next/next/no-img-element -- object URL, next/image не применим */}
                <img
                  alt={preview.filename}
                  className="max-h-full max-w-full object-contain"
                  src={preview.url}
                />
              </div>
            ) : null}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
