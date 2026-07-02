'use client';

import { createPortal } from 'react-dom';

type AttachmentDropzoneOverlayProps = {
  dropzoneRect: DOMRect | null;
};

export function AttachmentDropzoneOverlay({ dropzoneRect }: AttachmentDropzoneOverlayProps) {
  if (!dropzoneRect) {
    return null;
  }

  return createPortal(
    <div
      aria-hidden
      className="bg-default/80 pointer-events-none fixed z-50 box-border p-2.5"
      style={{
        top: dropzoneRect.top,
        left: dropzoneRect.left,
        width: dropzoneRect.width,
        height: dropzoneRect.height,
      }}
    >
      <div className="border-accent flex h-full w-full items-center justify-center border-2 border-dashed text-sm">
        Перетащите файлы для загрузки
      </div>
    </div>,
    document.body,
  );
}
