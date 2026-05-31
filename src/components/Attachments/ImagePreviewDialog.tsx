'use client';

import { Xmark } from '@gravity-ui/icons';
import { Modal, Spinner } from '@heroui/react';
import Image from 'next/image';
import { ButtonIcon } from '@/components/ButtonIcon';
import type { BoardCardAttachment } from '@/types/features/projects';
import { useKanbanAttachmentBlobUrl } from './hooks/useKanbanAttachmentBlobUrl';

type ImagePreviewDialogProps = {
  cardId: number;
  attachment: BoardCardAttachment;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
};

export function ImagePreviewDialog({
  cardId,
  attachment,
  isOpen,
  onOpenChange,
}: ImagePreviewDialogProps) {
  const { blobUrl, failed, loading } = useKanbanAttachmentBlobUrl(
    cardId,
    attachment.id,
    isOpen,
    'full',
  );

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container>
        <Modal.Dialog className="max-w-[min(96vw,1200px)]">
          <div className="modal__close-trigger">
            <ButtonIcon label="Закрыть" size="sm" slot="close" variant="primary">
              <Xmark className="size-4" />
            </ButtonIcon>
          </div>
          <Modal.Header>
            <Modal.Heading className="truncate">{attachment.filename}</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex min-h-[240px] items-center justify-center">
            {loading ? (
              <Spinner color="accent" size="lg" />
            ) : failed ? (
              <p className="text-muted text-sm">Не удалось загрузить изображение</p>
            ) : blobUrl ? (
              <div className="relative h-[80vh] w-full max-w-full">
                <Image
                  fill
                  unoptimized
                  alt={attachment.filename}
                  className="object-contain"
                  sizes="(max-width: 1200px) 96vw, 1200px"
                  src={blobUrl}
                />
              </div>
            ) : null}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
