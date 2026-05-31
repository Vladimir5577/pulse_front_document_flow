'use client';

import { useEffect, useRef, useState } from 'react';

function isFileDrag(event: DragEvent): boolean {
  return event.dataTransfer?.types.includes('Files') ?? false;
}

export function useAttachmentDropzone(
  dropzoneId: string | undefined,
  onAttachmentAdd: ((files: File[]) => void | Promise<void>) | undefined,
  disabled = false,
): DOMRect | null {
  const [dropzoneRect, setDropzoneRect] = useState<DOMRect | null>(null);
  const onAttachmentAddRef = useRef(onAttachmentAdd);
  const disabledRef = useRef(disabled);

  useEffect(() => {
    onAttachmentAddRef.current = onAttachmentAdd;
    disabledRef.current = disabled;
  }, [disabled, onAttachmentAdd]);

  useEffect(() => {
    if (!dropzoneId || !onAttachmentAddRef.current) {
      return;
    }

    const dropzone = document.getElementById(dropzoneId);
    if (!dropzone) {
      return;
    }

    let dragDepth = 0;

    const showOverlay = () => {
      setDropzoneRect(dropzone.getBoundingClientRect());
    };

    const hideOverlay = () => {
      setDropzoneRect(null);
    };

    const onDragEnter = (event: DragEvent) => {
      if (disabledRef.current || !isFileDrag(event)) {
        return;
      }
      event.preventDefault();
      dragDepth += 1;
      if (dragDepth === 1) {
        showOverlay();
      }
    };

    const onDragOver = (event: DragEvent) => {
      if (disabledRef.current || !isFileDrag(event)) {
        return;
      }
      event.preventDefault();
    };

    const onDragLeave = (event: DragEvent) => {
      if (!isFileDrag(event)) {
        return;
      }
      dragDepth -= 1;
      if (dragDepth <= 0) {
        dragDepth = 0;
        hideOverlay();
      }
    };

    const onDrop = (event: DragEvent) => {
      event.preventDefault();
      dragDepth = 0;
      hideOverlay();

      const addFiles = onAttachmentAddRef.current;
      if (disabledRef.current || !addFiles || !event.dataTransfer?.files.length) {
        return;
      }

      void addFiles(Array.from(event.dataTransfer.files));
    };

    dropzone.addEventListener('dragenter', onDragEnter);
    dropzone.addEventListener('dragover', onDragOver);
    dropzone.addEventListener('dragleave', onDragLeave);
    dropzone.addEventListener('drop', onDrop);

    return () => {
      dropzone.removeEventListener('dragenter', onDragEnter);
      dropzone.removeEventListener('dragover', onDragOver);
      dropzone.removeEventListener('dragleave', onDragLeave);
      dropzone.removeEventListener('drop', onDrop);
      hideOverlay();
    };
  }, [dropzoneId]);

  return dropzoneRect;
}
